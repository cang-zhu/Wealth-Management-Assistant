export class TavilySearchService {
    private apiKey: string;
    private baseUrl = 'https://api.tavily.com/search';

    constructor() {
        this.apiKey = import.meta.env.VITE_TAVILY_API_KEY || '';
        if (!this.apiKey) {
            console.warn("Tavily API Key is missing! Search functionality will be disabled.");
        } else {
            console.log("Tavily API Key loaded successfully.");
        }
    }

    async search(query: string, maxResults: number = 5): Promise<any[]> {
        if (!this.apiKey) return [];

        try {
            console.log(`[Tavily] Searching for: ${query}`);
            
            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    api_key: this.apiKey,
                    query: query,
                    search_depth: "basic",
                    include_answer: true,
                    include_images: false,
                    include_raw_content: false,
                    max_results: maxResults,
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Tavily API Error: ${response.status} - ${errText}`);
            }

            const data = await response.json();
            return data.results || [];
        } catch (error) {
            console.error("[Tavily] Search failed:", error);
            return [];
        }
    }

    // Helper to format search results for LLM context
    async searchAndFormat(query: string): Promise<string> {
        const results = await this.search(query);
        if (results.length === 0) return "No search results found.";

        return results.map((r, i) => 
            `[Result ${i+1}] ${r.title}\nURL: ${r.url}\nContent: ${r.content}\n`
        ).join('\n---\n');
    }
}
