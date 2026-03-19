export interface LLMResponse {
    content: string;
    structured_data?: any; // For JSON outputs
}

export interface LLMProvider {
    generateText(prompt: string, systemPrompt?: string): Promise<LLMResponse>;
    generateJSON(prompt: string, schema?: any): Promise<any>;
}

// Qwen Provider Implementation
export class QwenLLMProvider implements LLMProvider {
    private apiKey: string;
    private model: string;
    private baseUrl: string;

    constructor(apiKey: string, model: string = 'qwen-turbo', baseUrl: string = 'https://dashscope.aliyuncs.com/compatible-mode/v1') {
        this.apiKey = apiKey;
        this.model = model;
        this.baseUrl = baseUrl;
    }

    async generateText(prompt: string, systemPrompt?: string): Promise<LLMResponse> {
        console.log(`[Qwen] Generating text with model ${this.model}...`);
        
        try {
            const response = await fetch(`${this.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify({
                    model: this.model,
                    messages: [
                        { role: 'system', content: systemPrompt || 'You are a helpful assistant.' },
                        { role: 'user', content: prompt }
                    ],
                    // Enable web search for Master Agent or whenever explicitly requested via prompt context if model supports it
                    // Note: Qwen 'enable_search' parameter.
                    enable_search: true 
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Qwen API Error: ${response.status} - ${errorText}`);
            }

            const data = await response.json();
            const content = data.choices[0]?.message?.content || '';
            return { content };
        } catch (error) {
            console.error('Qwen API call failed:', error);
            // Fallback to mock for demo purposes if API fails (e.g. invalid key or network issue)
            // IMPORTANT: Return a valid structure that generateJSON can parse, or handle it there.
            return {
                content: JSON.stringify({
                    error: "API_CALL_FAILED",
                    details: String(error),
                    risk_score: 50, // Default safe score
                    summary: "由于 AI 服务暂时不可用，无法生成详细分析。请检查 API Key 配置或网络连接。",
                    recommendations: ["请稍后重试"]
                })
            };
        }
    }

    async generateJSON(prompt: string, schema?: any): Promise<any> {
        console.log(`[Qwen] Generating JSON with model ${this.model}...`);
        const systemPrompt = "You are a helpful assistant. You must output valid JSON only.";
        
        // Append instruction to force JSON
        const jsonPrompt = `${prompt}\n\nIMPORTANT: Output strictly valid JSON format.`;

        const response = await this.generateText(jsonPrompt, systemPrompt);
        
        try {
            // Simple JSON extraction regex in case of markdown wrapping
            const jsonMatch = response.content.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? jsonMatch[0] : response.content;
            return JSON.parse(jsonStr);
        } catch (e) {
            console.error("Failed to parse JSON from Qwen response:", e);
            return { error: "Failed to parse JSON", raw: response.content };
        }
    }
}

// Mock Provider for other types or fallback
export class MockLLMProvider implements LLMProvider {
    private providerName: string;

    constructor(provider: string = 'mock') {
        this.providerName = provider;
    }

    async generateText(prompt: string, systemPrompt?: string): Promise<LLMResponse> {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return {
            content: `[Mock Output from ${this.providerName}] Analysis complete.`
        };
    }

    async generateJSON(prompt: string, schema?: any): Promise<any> {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return {
            risk_score: Math.floor(Math.random() * 100),
            reasoning: ["Mock reasoning 1", "Mock reasoning 2"],
            details: "Mock details"
        };
    }
}

// Factory to get specific Qwen provider based on role
export const getLLM = (role: string, customConfig?: any) => {
    // If user provided a custom config for this specific agent (from DB)
    if (customConfig && customConfig.apiKey && customConfig.model) {
        console.log(`[LLM Factory] Using custom config for ${role}: ${customConfig.provider} - ${customConfig.model}`);
        
        // Handle different providers (OpenAI compatible vs DashScope compatible)
        // Most providers use OpenAI standard API format now
        return new QwenLLMProvider(customConfig.apiKey, customConfig.model, customConfig.baseUrl);
    }

    // Map roles to specific keys and models
    switch (role) {
        case 'Macro Economist':
            return new QwenLLMProvider(import.meta.env.VITE_QWEN_API_KEY_MACRO || '', 'qwen-plus');
        
        case 'Chief Risk Officer': // Master
            return new QwenLLMProvider(import.meta.env.VITE_QWEN_API_KEY_MASTER || '', 'qwen-max');
            
        case 'Critic':
            return new QwenLLMProvider(import.meta.env.VITE_QWEN_API_KEY_CRITIC || '', 'qwen-max');
            
        case 'Sentiment Analyst':
            return new QwenLLMProvider(import.meta.env.VITE_QWEN_API_KEY_SENTIMENT || '', 'qwen-turbo');
            
        case 'Manager Profiler':
            return new QwenLLMProvider(import.meta.env.VITE_QWEN_API_KEY_MANAGER || '', 'qwen-plus');
            
        case 'Industry Analyst':
            return new QwenLLMProvider(import.meta.env.VITE_QWEN_API_KEY_INDUSTRY || '', 'qwen-plus');
            
        default:
            // Default fallback
            console.warn(`No specific Qwen config found for role: ${role}, using default.`);
            return new QwenLLMProvider('', 'qwen-turbo');
    }
};
