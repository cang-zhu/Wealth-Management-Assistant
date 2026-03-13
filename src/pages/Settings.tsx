
import React, { useState, useEffect } from 'react';
import { Card, Form, Select, Switch, Button, message, Typography, Divider } from 'antd';
import { supabase } from '../supabase/client';
import { useAuthStore } from '../store/authStore';

const { Title, Text } = Typography;
const { Option } = Select;

const Settings: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const { user } = useAuthStore();

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('risk_preference, email_notifications, subscription_tier, report_time, data_collection_consent')
        .eq('id', user?.id)
        .single();

      if (error) throw error;
      if (data) {
        form.setFieldsValue({
            ...data,
            report_time: data.report_time ? data.report_time.substring(0, 5) : '14:45',
            data_collection_consent: data.data_collection_consent
        });
      }
    } catch (error: any) {
      message.error('获取设置失败: ' + error.message);
    }
  };

  useEffect(() => {
    if (user) {
      fetchSettings();
    }
  }, [user]);

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({
          risk_preference: values.risk_preference,
          email_notifications: values.email_notifications,
          report_time: values.report_time,
          data_collection_consent: values.data_collection_consent,
        })
        .eq('id', user?.id);

      if (error) throw error;
      message.success('设置保存成功');
    } catch (error: any) {
      message.error('保存设置失败: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const isPremium = (tier?: string) => tier === 'premium_i' || tier === 'premium_ii';

  return (
    <div className="p-6">
      <Title level={3} className="mb-6">个人设置</Title>
      
      <Card className="max-w-2xl">
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          initialValues={{
            risk_preference: 'medium',
            email_notifications: true,
            subscription_tier: 'free',
            report_time: '14:45'
          }}
        >
          <Title level={4}>偏好设置</Title>
          <Divider />
          
          <Form.Item
            name="subscription_tier"
            label="会员等级"
            hidden
          >
            <Select disabled /> 
          </Form.Item>
          
           <div className="mb-6">
            <Text type="secondary">当前会员等级：</Text>
            <Text strong className="ml-2 uppercase text-blue-600">
                {form.getFieldValue('subscription_tier') || 'Free'}
            </Text>
            {!isPremium(form.getFieldValue('subscription_tier')) && (
                 <Button type="link" size="small">升级会员</Button>
            )}
          </div>

          <Form.Item
            name="report_time"
            label="每日报告时间"
            extra={
                isPremium(form.getFieldValue('subscription_tier')) 
                ? "您可以自定义 14:25 - 14:45 之间的报告生成时间" 
                : "普通用户统一于 14:45 生成报告，升级会员可自定义时间"
            }
          >
             <Select disabled={!isPremium(form.getFieldValue('subscription_tier'))}>
                <Option value="14:25">14:25 (早盘分析)</Option>
                <Option value="14:30">14:30</Option>
                <Option value="14:35">14:35</Option>
                <Option value="14:40">14:40</Option>
                <Option value="14:45">14:45 (收盘分析)</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="risk_preference"
            label="风险承受能力"
            extra="系统将根据您的风险偏好调整分析建议"
          >
            <Select>
              <Option value="conservative">保守型 (低风险低收益)</Option>
              <Option value="medium">稳健型 (中等风险中等收益)</Option>
              <Option value="aggressive">进取型 (高风险高收益)</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="email_notifications"
            label="邮件通知"
            valuePropName="checked"
            extra="开启后，每日风险报告将发送至您的注册邮箱"
          >
            <Switch />
          </Form.Item>

          <Form.Item
            name="data_collection_consent"
            label="行为数据采集授权"
            valuePropName="checked"
            extra="授权系统收集您的投资操作数据（仅限交易行为与页面浏览），用于 AI 更精准地修正您的风险画像。我们承诺数据仅用于优化您的个人体验，绝不外泄。"
          >
            <Switch />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading}>
              保存设置
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Card className="max-w-2xl mt-6">
        <Title level={4}>账号信息</Title>
        <Divider />
        <div className="flex flex-col gap-4">
            <div>
                <Text type="secondary">注册邮箱</Text>
                <div><Text strong>{user?.email}</Text></div>
            </div>
            <div>
                <Text type="secondary">用户ID</Text>
                <div><Text code>{user?.id}</Text></div>
            </div>
        </div>
      </Card>
    </div>
  );
};

export default Settings;
