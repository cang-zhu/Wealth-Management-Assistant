
import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Select, Button, Slider, Typography, message, Alert, Tabs, Radio, Tooltip, Switch, Modal } from 'antd';
import { InfoCircleOutlined, RobotOutlined, CloseOutlined } from '@ant-design/icons';
import { supabase } from '../supabase/client';
import { useAuthStore } from '../store/authStore';

const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;
const { Option } = Select;

const AiConfig: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [userRole, setUserRole] = useState<string>('normal');
  const [form] = Form.useForm();
  const { user } = useAuthStore();
  const [isAiModalVisible, setIsAiModalVisible] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [excludedFactors, setExcludedFactors] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      fetchUserRole();
      fetchRiskProfile();
    }
  }, [user]);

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

      <Tabs defaultActiveKey="1">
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
        
        <TabPane tab="API 集成" key="2">
            <Card className="max-w-2xl">
                <Form layout="vertical">
                    <Title level={4}>自定义模型 API</Title>
                    <Paragraph type="secondary">配置您的私有模型 API，系统将通过该接口获取更深度的分析结果。</Paragraph>
                    
                    <Form.Item label="API Endpoint URL" name="api_url">
                        <Input placeholder="https://api.example.com/v1/analyze" />
                    </Form.Item>
                    
                    <Form.Item label="API Key" name="api_key">
                        <Input.Password placeholder="sk-..." />
                    </Form.Item>

                    <Form.Item>
                        <Button type="primary">验证并保存</Button>
                    </Form.Item>
                </Form>
            </Card>
        </TabPane>

        {userRole === 'advanced_ii' || userRole === 'admin' ? (
            <TabPane tab="Agent 工作流" key="3">
                <Card>
                    <Title level={4}>智能 Agent 配置</Title>
                    <Paragraph>配置基于 LangChain 的智能 Agent 工作流，支持多步骤推理和工具调用。</Paragraph>
                    <div className="h-64 bg-gray-50 flex items-center justify-center border border-dashed rounded">
                        <Text type="secondary">可视化工作流编辑器 (开发中)</Text>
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
    </div>
  );
};

export default AiConfig;
