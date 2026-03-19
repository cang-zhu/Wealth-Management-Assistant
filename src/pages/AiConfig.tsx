
import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Select, Button, Slider, Typography, message, Alert, Tabs, Radio, Tooltip, Modal, Row, Col, Tag, Avatar, Badge } from 'antd';
import { InfoCircleOutlined, RobotOutlined, CloseOutlined, PlusOutlined, CheckCircleFilled } from '@ant-design/icons';
import { supabase } from '../supabase/client';
import { useAuthStore } from '../store/authStore';

const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;
const { Option } = Select;

// 预设模型配置数据
const PRESET_MODELS = [
  {
    provider: 'Aliyun',
    name: '阿里云 (通义千问)',
    icon: 'https://img.alicdn.com/imgextra/i4/O1CN01c26iB51dyR3uNGQcE_!!6000000003805-2-tps-120-120.png',
    models: [
      { id: 'qwen-turbo', name: 'Qwen Turbo', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', tags: ['性价比'] },
      { id: 'qwen-plus', name: 'Qwen Plus', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', tags: ['均衡'] },
      { id: 'qwen-max', name: 'Qwen Max', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', tags: ['最强'] },
    ]
  },
  {
    provider: 'DeepSeek',
    name: 'DeepSeek',
    icon: 'https://chat.deepseek.com/favicon.ico',
    models: [
      { id: 'deepseek-chat', name: 'DeepSeek Chat', baseUrl: 'https://api.deepseek.com/v1', tags: ['通用'] },
      { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner', baseUrl: 'https://api.deepseek.com/v1', tags: ['推理'] },
    ]
  },
  {
    provider: 'OpenAI',
    name: 'OpenAI',
    icon: 'https://openai.com/favicon.ico',
    models: [
      { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', baseUrl: 'https://api.openai.com/v1', tags: ['快速'] },
      { id: 'gpt-4', name: 'GPT-4', baseUrl: 'https://api.openai.com/v1', tags: ['经典'] },
      { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', baseUrl: 'https://api.openai.com/v1', tags: ['最新'] },
    ]
  },
  {
    provider: 'Zhipu',
    name: '智谱AI (GLM)',
    icon: 'https://chatglm.cn/img/icons/favicon-32x32.png',
    models: [
      { id: 'glm-4', name: 'GLM-4', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', tags: ['国产'] },
      { id: 'glm-4-flash', name: 'GLM-4 Flash', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', tags: ['免费/高速'] },
    ]
  },
  {
    provider: 'Volcengine',
    name: '火山引擎 (豆包)',
    icon: 'https://www.volcengine.com/favicon.ico',
    models: [
      { id: 'doubao-pro', name: 'Doubao Pro', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', tags: ['字节跳动'] },
    ]
  }
];

const AiConfig: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [userRole, setUserRole] = useState<string>('normal');
  const [form] = Form.useForm();
  const [apiForm] = Form.useForm();
  const { user } = useAuthStore();
  const [isAiModalVisible, setIsAiModalVisible] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [excludedFactors, setExcludedFactors] = useState<string[]>([]);
  
  // Model Config State
  const [selectedModel, setSelectedModel] = useState<any>(null);
  const [isModelModalVisible, setIsModelModalVisible] = useState(false);
  const [currentConfig, setCurrentConfig] = useState<any>(null);
  const [activeProvider, setActiveProvider] = useState<string>('all');
  
  // Agent Config State
  const [agentConfigs, setAgentConfigs] = useState<Record<string, any>>({});
  const [configuringAgent, setConfiguringAgent] = useState<string | null>(null);

  const AGENTS_LIST = [
      { id: 'master', name: '总控专家 (Master Agent)', desc: '负责汇总报告与最终打分，需要极强的推理和长文本能力。' },
      { id: 'macro', name: '宏观环境分析专家', desc: '分析政策与地缘政治风险。' },
      { id: 'industry', name: '行业与主题专家', desc: '分析板块轮动与集中度风险。' },
      { id: 'manager', name: '基金经理行为分析专家', desc: '分析风格漂移与换手率。' },
      { id: 'sentiment', name: '情绪与舆情专家', desc: '分析市场情绪与新闻，速度优先。' },
      { id: 'critic', name: '反向审查专家', desc: '负责挑刺与逻辑审查，需要极强的推理能力。' },
  ];

  useEffect(() => {
    if (user) {
      fetchUserRole();
      fetchRiskProfile();
      fetchModelConfig();
      fetchAgentConfigs();
    }
  }, [user]);

  const fetchAgentConfigs = async () => {
      try {
          const { data, error } = await supabase
              .from('user_agent_configs')
              .select('*')
              .eq('user_id', user?.id);
          
          if (data) {
              const configsMap: Record<string, any> = {};
              data.forEach(item => {
                  configsMap[item.agent_type] = item;
              });
              setAgentConfigs(configsMap);
          }
      } catch (err) {
          console.log("Failed to fetch agent configs", err);
      }
  };

  const fetchUserRole = async () => {
    const { data } = await supabase.from('users').select('role').eq('id', user?.id).single();
    if (data) {
      setUserRole(data.role);
    }
  };

  const fetchRiskProfile = async () => {
      const { data } = await supabase.from('users').select('risk_profile_config').eq('id', user?.id).single();
      if (data && data.risk_profile_config) {
          const config = data.risk_profile_config;
          form.setFieldsValue(config);
          if (config.excluded_factors) {
              setExcludedFactors(config.excluded_factors);
          }
      }
  };

  const fetchModelConfig = async () => {
      try {
          const { data, error } = await supabase
              .from('user_model_configs')
              .select('*')
              .eq('user_id', user?.id)
              .eq('model_type', 'custom_api')
              .single();
          
          if (data && data.api_config) {
              setCurrentConfig(data.api_config);
          }
      } catch (err) {
          console.log("No existing model config found");
      }
  };

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
        const finalConfig = { ...values, excluded_factors: excludedFactors };
        const { error } = await supabase
            .from('users')
            .update({ risk_profile_config: finalConfig })
            .eq('id', user?.id);

        if (error) throw error;
        message.success('风险画像已更新');
    } catch (error: any) {
        message.error('保存失败: ' + error.message);
    } finally {
        setLoading(false);
    }
  };

  const handleModelSelect = (model: any, provider: any) => {
      setSelectedModel({ ...model, providerName: provider.name, providerIcon: provider.icon });
      // 如果当前已经配置了该模型，回填 Key
      if (currentConfig && currentConfig.model === model.id) {
          apiForm.setFieldsValue({ 
              apiKey: currentConfig.apiKey,
              baseUrl: currentConfig.baseUrl || model.baseUrl 
          });
      } else {
          apiForm.setFieldsValue({ 
              apiKey: '',
              baseUrl: model.baseUrl 
          });
      }
      setIsModelModalVisible(true);
  };

  const handleSaveModelConfig = async () => {
      try {
          const values = await apiForm.validateFields();
          setLoading(true);
          
          const newConfig = {
              provider: selectedModel.providerName,
              model: selectedModel.id,
              modelName: selectedModel.name,
              apiKey: values.apiKey,
              baseUrl: values.baseUrl,
              updatedAt: new Date().toISOString()
          };

          if (configuringAgent) {
              // Save to user_agent_configs for specific agent
              const existingAgentConfig = agentConfigs[configuringAgent];
              let error;

              if (existingAgentConfig) {
                  const { error: updateError } = await supabase
                      .from('user_agent_configs')
                      .update({ 
                          workflow_config: newConfig,
                          is_active: true
                      })
                      .eq('id', existingAgentConfig.id);
                  error = updateError;
              } else {
                  const { error: insertError } = await supabase
                      .from('user_agent_configs')
                      .insert({
                          user_id: user?.id,
                          agent_type: configuringAgent,
                          workflow_config: newConfig,
                          is_active: true
                      });
                  error = insertError;
              }

              if (error) throw error;
              message.success(`已成功为 ${AGENTS_LIST.find(a => a.id === configuringAgent)?.name} 配置模型`);
              fetchAgentConfigs(); // Refresh
          } else {
              // Save to user_model_configs (Global)
              const { data: existing } = await supabase
                  .from('user_model_configs')
                  .select('id')
                  .eq('user_id', user?.id)
                  .eq('model_type', 'custom_api')
                  .single();

              let error;
              
              if (existing) {
                  const { error: updateError } = await supabase
                      .from('user_model_configs')
                      .update({ 
                          api_config: newConfig,
                          is_active: true
                      })
                      .eq('id', existing.id);
                  error = updateError;
              } else {
                  const { error: insertError } = await supabase
                      .from('user_model_configs')
                      .insert({
                          user_id: user?.id,
                          model_type: 'custom_api',
                          api_config: newConfig,
                          is_active: true
                      });
                  error = insertError;
              }

              if (error) throw error;
              message.success(`已成功配置全局模型: ${selectedModel.name}`);
              setCurrentConfig(newConfig);
          }

          setIsModelModalVisible(false);
          setConfiguringAgent(null);
      } catch (error: any) {
          message.error('保存模型配置失败: ' + error.message);
      } finally {
          setLoading(false);
      }
  };

  const toggleExclusion = (name: string) => {
      setExcludedFactors(prev => 
          prev.includes(name) 
          ? prev.filter(f => f !== name) 
          : [...prev, name]
      );
  };

  const handleAiAsk = async () => {
      if (!aiQuestion.trim()) return;
      setAiLoading(true);
      // Mock AI response for now
      setTimeout(() => {
          setAiAnswer(`关于"${aiQuestion}"的分析：根据您的描述，建议您重点关注[最大回撤]和[短期波动]因子。如果您是长期持有者，可以适当降低对短期波动的关注。`);
          setAiLoading(false);
      }, 1500);
  };

  const ImportanceSlider = ({ name, label, tooltip }: { name: string, label: string, tooltip: string }) => {
      const isExcluded = excludedFactors.includes(name);
      
      return (
      <div className={`p-4 border rounded transition-all ${isExcluded ? 'bg-gray-100 opacity-60' : 'bg-white'}`}>
          <div className="flex justify-between items-center mb-2">
              <span>
                {label} <Tooltip title={tooltip}><InfoCircleOutlined style={{ color: '#1890ff' }} /></Tooltip>
              </span>
              <Tooltip title={isExcluded ? "点击启用该因子" : "点击划掉（忽略）该因子"}>
                  <Button 
                    type="text" 
                    size="small" 
                    icon={<CloseOutlined style={{ color: isExcluded ? '#999' : '#ff4d4f' }} />} 
                    className={isExcluded ? "" : "opacity-0 hover:opacity-100"}
                    onClick={() => toggleExclusion(name)}
                  >
                      {isExcluded ? "已忽略" : "忽略"}
                  </Button>
              </Tooltip>
          </div>
          
          <Form.Item 
            name={name}
            initialValue={3}
            noStyle
          >
              <Slider 
                min={1} 
                max={5} 
                marks={{ 1: '极低', 2: '低', 3: '中', 4: '高', 5: '极高' }} 
                step={null}
                disabled={isExcluded}
                tooltip={{ formatter: (val) => ['极低', '低', '中', '高', '极高'][(val || 1) - 1] }}
              />
          </Form.Item>
      </div>
  )};

  if (userRole === 'normal') {
    return (
      <div className="p-6">
        <Title level={3} className="mb-6">AI 模型配置</Title>
        <Alert
          message="权限不足"
          description="当前功能仅面向高等用户开放。请升级您的账户以解锁自定义 AI 模型、API 集成和智能 Agent 功能。"
          type="warning"
          showIcon
          action={
            <Button size="small" type="primary">
              立即升级
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="p-6">
      <Title level={3} className="mb-6">AI 模型配置</Title>

      <Tabs defaultActiveKey="2">
        <TabPane tab="模型选择" key="2">
            <div className="mb-6">
                <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2">
                    <Button 
                        type={activeProvider === 'all' ? 'primary' : 'default'} 
                        onClick={() => setActiveProvider('all')}
                        shape="round"
                    >
                        全部
                    </Button>
                    {PRESET_MODELS.map(provider => (
                        <Button
                            key={provider.provider}
                            type={activeProvider === provider.provider ? 'primary' : 'default'}
                            onClick={() => setActiveProvider(provider.provider)}
                            shape="round"
                            icon={provider.icon ? <Avatar src={provider.icon} size={16} /> : null}
                        >
                            {provider.name}
                        </Button>
                    ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {PRESET_MODELS
                        .filter(p => activeProvider === 'all' || p.provider === activeProvider)
                        .flatMap(provider => 
                            provider.models.map(model => ({ ...model, provider }))
                        )
                        .map((item) => {
                            const isSelected = currentConfig?.model === item.id;
                            return (
                                <Card 
                                    key={item.id}
                                    hoverable
                                    className={`cursor-pointer transition-all ${isSelected ? 'border-blue-500 bg-blue-50' : 'hover:border-blue-300'}`}
                                    onClick={() => handleModelSelect(item, item.provider)}
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex items-center gap-2">
                                            <Avatar shape="square" src={item.provider.icon} />
                                            <div>
                                                <div className="font-medium">{item.name}</div>
                                                <div className="text-xs text-gray-500">{item.provider.name}</div>
                                            </div>
                                        </div>
                                        {isSelected && <CheckCircleFilled className="text-blue-500 text-xl" />}
                                    </div>
                                    <div className="flex flex-wrap gap-1 mt-2">
                                        {item.tags?.map(tag => (
                                            <Tag key={tag} color="blue" className="mr-0 text-xs">{tag}</Tag>
                                        ))}
                                    </div>
                                </Card>
                            );
                        })
                    }
                </div>
            </div>
            
            {/* 当前配置展示 */}
            {currentConfig && (
                <Alert
                    message="当前生效模型"
                    description={
                        <div className="flex items-center gap-2 mt-1">
                            <Text strong>{currentConfig.provider} - {currentConfig.modelName}</Text>
                            <Tag color="green">已激活</Tag>
                        </div>
                    }
                    type="success"
                    showIcon
                    className="mb-4"
                />
            )}
        </TabPane>

        <TabPane tab="风险画像配置" key="1">
            <Card className="max-w-3xl">
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={onFinish}
                >
                    <div className="flex justify-between items-center mb-4">
                        <Title level={4} style={{ marginBottom: 0 }}>用户风险画像与因子权重</Title>
                        <Button 
                            type="dashed" 
                            icon={<RobotOutlined />} 
                            onClick={() => setIsAiModalVisible(true)}
                        >
                            不确定如何选择？询问 AI 助手
                        </Button>
                    </div>
                    <Paragraph type="secondary">
                        请根据您的投资偏好设置各风险因子的重视程度（1-5级）。系统将基于此画像为您提供个性化的风险分析报告。
                        系统也会根据您的后续操作行为持续修正此画像。
                    </Paragraph>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                        <ImportanceSlider 
                            name="volatility_weight" 
                            label="波动率重视度" 
                            tooltip="您对资产价格上下波动的敏感程度。重视度越高，系统对高波动资产的警示越强。" 
                        />
                        <ImportanceSlider 
                            name="drawdown_weight" 
                            label="最大回撤重视度" 
                            tooltip="您对资产历史最大跌幅的介意程度。高重视度意味着您更看重资产组合的抗跌能力。" 
                        />
                        <ImportanceSlider 
                            name="sharpe_weight" 
                            label="夏普比率 (性价比)" 
                            tooltip="衡量风险调整后收益的指标。重视度高表示您追求单位风险下的超额收益最大化。" 
                        />
                        <ImportanceSlider 
                            name="calmar_ratio" 
                            label="Calmar 比率" 
                            tooltip="年化收益率与最大回撤之比。相比夏普比率，它更侧重于考察极端下跌风险下的收益能力。" 
                        />
                        <ImportanceSlider 
                            name="industry_concentration" 
                            label="行业集中度" 
                            tooltip="投资组合在单一行业的暴露程度。高重视度表示您希望分散行业风险，避免押注单一赛道。" 
                        />
                        <ImportanceSlider 
                            name="single_holding_concentration" 
                            label="单一持仓集中度" 
                            tooltip="单只基金占总资产的比例。高重视度表示您希望避免单只基金对组合产生过大影响。" 
                        />
                        <ImportanceSlider 
                            name="short_term_volatility" 
                            label="短期波动接受度" 
                            tooltip="您是否能接受短期内资产的大幅震荡。注意：此处选“高”意味着您【非常介意】短期波动（即容忍度低），系统会加强预警。" 
                        />
                        <ImportanceSlider 
                            name="long_term_stability" 
                            label="长期稳定优先" 
                            tooltip="是否将长期稳健增值作为首要目标，而非短期爆发。高重视度将引导系统推荐稳健型策略。" 
                        />
                         <ImportanceSlider 
                            name="overseas_sensitivity" 
                            label="海外资产敏感度" 
                            tooltip="对QDII等海外资产的风险关注度。高重视度表示您对汇率风险、地缘政治风险较为敏感。" 
                        />
                    </div>

                    <div className="mt-4 border-t pt-4">
                        <Form.Item 
                            label="风险承受级别" 
                            name="risk_tolerance" 
                            rules={[{ required: true }]}
                            tooltip="您对自己整体风险承受能力的自我评估。"
                        >
                            <Select placeholder="请选择">
                                <Option value="conservative">保守型 (宁愿少赚，绝不亏损)</Option>
                                <Option value="balanced">稳健型 (追求风险与收益的平衡)</Option>
                                <Option value="aggressive">进取型 (愿意承担高风险以博取高收益)</Option>
                            </Select>
                        </Form.Item>

                        <Form.Item 
                            name="focus_major_risks_only" 
                            label="风险关注范围" 
                            tooltip="选择是否只看重大风险预警，过滤掉细微的日常波动噪音。"
                        >
                             <Radio.Group>
                                <Radio value={true}>只关注重大风险 (过滤噪音)</Radio>
                                <Radio value={false}>关注所有细节 (全面监控)</Radio>
                            </Radio.Group>
                        </Form.Item>
                    </div>

                    <Form.Item className="mt-6">
                        <Button type="primary" htmlType="submit" loading={loading} block>保存画像配置</Button>
                    </Form.Item>
                </Form>
            </Card>
        </TabPane>
        
        {userRole === 'advanced_ii' || userRole === 'admin' ? (
            <TabPane tab="Agent 工作流配置" key="3">
                <Card>
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <Title level={4} style={{ marginBottom: 0 }}>多智能体模型分配</Title>
                            <Paragraph type="secondary" className="mt-1">
                                为每个专家 Agent 指定专门的语言模型。若未配置，将默认使用全局模型或系统预设配置。
                            </Paragraph>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {AGENTS_LIST.map(agent => {
                            const agentConfig = agentConfigs[agent.id]?.workflow_config;
                            const isConfigured = !!agentConfig;

                            return (
                                <Card 
                                    key={agent.id} 
                                    size="small" 
                                    className={`border ${isConfigured ? 'border-purple-300 bg-purple-50' : 'border-gray-200'}`}
                                    actions={[
                                        <Button 
                                            type="link" 
                                            onClick={() => {
                                                setConfiguringAgent(agent.id);
                                                setIsModelModalVisible(true);
                                                // Reset API form when opening for a new agent without config
                                                if (!isConfigured) {
                                                    apiForm.resetFields();
                                                    setSelectedModel(null);
                                                }
                                            }}
                                        >
                                            {isConfigured ? '修改模型' : '配置专属模型'}
                                        </Button>
                                    ]}
                                >
                                    <Card.Meta
                                        avatar={
                                            <Avatar style={{ backgroundColor: isConfigured ? '#722ed1' : '#bfbfbf' }} icon={<RobotOutlined />} />
                                        }
                                        title={
                                            <div className="flex justify-between items-center">
                                                <span>{agent.name}</span>
                                                {isConfigured && <Tag color="purple">已配置</Tag>}
                                            </div>
                                        }
                                        description={
                                            <div className="mt-2 h-20">
                                                <div className="text-xs text-gray-500 mb-2">{agent.desc}</div>
                                                {isConfigured ? (
                                                    <div className="bg-white p-2 rounded text-xs border border-purple-100 flex items-center gap-2">
                                                        <Avatar size={16} src={PRESET_MODELS.find(p => p.name === agentConfig.provider)?.icon} />
                                                        <span className="font-semibold text-purple-700">{agentConfig.modelName}</span>
                                                    </div>
                                                ) : (
                                                    <div className="text-xs text-gray-400 italic flex items-center h-8">
                                                        使用默认模型配置
                                                    </div>
                                                )}
                                            </div>
                                        }
                                    />
                                </Card>
                            );
                        })}
                    </div>
                </Card>
            </TabPane>
        ) : null}
      </Tabs>
      
      <Modal
          title="AI 风险画像助手"
          open={isAiModalVisible}
          onCancel={() => setIsAiModalVisible(false)}
          footer={null}
      >
          <Paragraph>
              请描述您的投资目标（如：我想为养老做准备，不想亏损本金）或您对当前市场的看法，AI 将为您推荐合适的因子配置。
          </Paragraph>
          <div className="mb-4">
            <Input.TextArea 
                rows={4} 
                placeholder="例如：我是一个保守的投资者，最看重资金安全，希望长期跑赢通胀即可..." 
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
            />
          </div>
          <div className="text-right mb-4">
              <Button type="primary" loading={aiLoading} onClick={handleAiAsk} icon={<RobotOutlined />}>
                  获取建议
              </Button>
          </div>
          {aiAnswer && (
              <Alert 
                message="AI 建议" 
                description={aiAnswer} 
                type="info" 
                showIcon 
                icon={<RobotOutlined />}
              />
          )}
      </Modal>

      {/* 模型配置弹窗 */}
      <Modal
          title={`配置 ${selectedModel?.name || ''}`}
          open={isModelModalVisible}
          onCancel={() => setIsModelModalVisible(false)}
          onOk={handleSaveModelConfig}
          okText="确认配置"
          confirmLoading={loading}
      >
          <Form form={apiForm} layout="vertical">
              <div className="flex items-center gap-3 mb-6 p-4 bg-gray-50 rounded">
                  <Avatar shape="square" src={selectedModel?.providerIcon} size={48} />
                  <div>
                      <div className="font-bold text-lg">{selectedModel?.name}</div>
                      <div className="text-gray-500">{selectedModel?.providerName}</div>
                  </div>
              </div>

              <Form.Item label="API Endpoint (Base URL)" name="baseUrl" tooltip="默认为官方地址，通常无需修改">
                  <Input readOnly className="bg-gray-100 text-gray-500" />
              </Form.Item>
              
              <Form.Item 
                  label="API Key" 
                  name="apiKey" 
                  rules={[{ required: true, message: '请输入 API Key' }]}
                  tooltip="您的密钥仅加密存储于您自己的账户中"
              >
                  <Input.Password placeholder={`请输入 ${selectedModel?.providerName} API Key`} />
              </Form.Item>
          </Form>
      </Modal>
    </div>
  );
};

export default AiConfig;
