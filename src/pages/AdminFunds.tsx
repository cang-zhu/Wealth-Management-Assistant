import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, Select, Tag, message, Space, Typography, Tooltip } from 'antd';
import { EditOutlined, ReloadOutlined, InfoCircleOutlined, SearchOutlined } from '@ant-design/icons';
import { supabase } from '../supabase/client';
import { FundTagger } from '../services/ai/fundTagger';

const { Title, Text } = Typography;
const { Option } = Select;

const AdminFunds: React.FC = () => {
    const [funds, setFunds] = useState<any[]>([]);
    const [filteredFunds, setFilteredFunds] = useState<any[]>([]);
    const [searchText, setSearchText] = useState('');
    const [loading, setLoading] = useState(false);
    const [editingFund, setEditingFund] = useState<any>(null);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [form] = Form.useForm();

    const fetchFunds = async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('fund_catalog')
            .select('*')
            .order('updated_at', { ascending: false });
        
        if (error) {
            message.error('加载基金列表失败');
        } else {
            setFunds(data || []);
            setFilteredFunds(data || []);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchFunds();
    }, []);

    useEffect(() => {
        if (!searchText.trim()) {
            setFilteredFunds(funds);
            return;
        }
        const lowerSearch = searchText.toLowerCase();
        const filtered = funds.filter(item => 
            item.code.toLowerCase().includes(lowerSearch) || 
            item.name.toLowerCase().includes(lowerSearch)
        );
        setFilteredFunds(filtered);
    }, [searchText, funds]);

    const handleEdit = (record: any) => {
        setEditingFund(record);
        form.setFieldsValue({
            asset_class: record.tags?.asset_class,
            strategy: record.tags?.strategy,
            sub_type: record.tags?.sub_type,
            themes: record.tags?.themes || [],
            index_target: record.tags?.index_target,
            tracking_method: record.tags?.tracking_method,
            qdii_category: record.tags?.qdii_category
        });
        setIsModalVisible(true);
    };

    const handleSave = async (values: any) => {
        try {
            const updatedTags = {
                ...editingFund.tags,
                ...values
            };

            const { error } = await supabase
                .from('fund_catalog')
                .update({ tags: updatedTags, updated_at: new Date().toISOString() })
                .eq('code', editingFund.code);

            if (error) throw error;

            message.success('基金标签更新成功');
            setIsModalVisible(false);
            fetchFunds();
        } catch (error: any) {
            message.error('更新失败: ' + error.message);
        }
    };

    const handleAutoTag = async (record: any) => {
        try {
            message.loading({ content: '正在重新生成标签...', key: 'tagging' });
            await FundTagger.autoTagFund(record.code, record.name); // Will update DB
            message.success({ content: '标签已重新生成', key: 'tagging' });
            fetchFunds();
        } catch (error) {
            message.error({ content: '自动打标失败', key: 'tagging' });
        }
    };

    const columns = [
        {
            title: '代码',
            dataIndex: 'code',
            width: 100,
        },
        {
            title: '名称',
            dataIndex: 'name',
            width: 200,
        },
        {
            title: '资产大类',
            dataIndex: ['tags', 'asset_class'],
            render: (text: string) => <Tag color="blue">{text || '未分类'}</Tag>
        },
        {
            title: '策略/细分',
            render: (_: any, record: any) => (
                <Space direction="vertical" size={0}>
                    <Text type="secondary" style={{ fontSize: 12 }}>{record.tags?.strategy}</Text>
                    <Text style={{ fontSize: 12 }}>{record.tags?.sub_type}</Text>
                </Space>
            )
        },
        {
            title: '主题/赛道',
            dataIndex: ['tags', 'themes'],
            render: (themes: string[]) => (
                <Space wrap>
                    {themes?.map(t => <Tag key={t}>{t}</Tag>)}
                </Space>
            )
        },
        {
            title: '特殊分类',
            render: (_: any, record: any) => {
                const tags = [];
                if (record.tags?.index_target) tags.push(<Tag color="orange" key="idx">{record.tags.index_target}</Tag>);
                if (record.tags?.qdii_category) tags.push(<Tag color="purple" key="qdii">{record.tags.qdii_category}</Tag>);
                return <Space wrap>{tags}</Space>;
            }
        },
        {
            title: '操作',
            key: 'action',
            render: (_: any, record: any) => (
                <Space>
                    <Button 
                        type="text" 
                        icon={<EditOutlined />} 
                        onClick={() => handleEdit(record)}
                    >
                        编辑
                    </Button>
                    <Tooltip title="根据名称重新自动生成标签">
                        <Button 
                            type="text" 
                            icon={<ReloadOutlined />} 
                            onClick={() => handleAutoTag(record)} 
                        />
                    </Tooltip>
                </Space>
            )
        }
    ];

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <Title level={3}>基金标签管理 (管理员)</Title>
                <Space>
                    <Input 
                        placeholder="搜索代码或名称" 
                        prefix={<SearchOutlined />} 
                        value={searchText}
                        onChange={e => setSearchText(e.target.value)}
                        style={{ width: 250 }}
                        allowClear
                    />
                    <Button icon={<ReloadOutlined />} onClick={fetchFunds}>刷新列表</Button>
                </Space>
            </div>

            <Table 
                columns={columns} 
                dataSource={filteredFunds} 
                rowKey="code" 
                loading={loading}
                pagination={{ pageSize: 10 }}
            />

            <Modal
                title={`编辑标签 - ${editingFund?.name}`}
                open={isModalVisible}
                onCancel={() => setIsModalVisible(false)}
                onOk={() => form.submit()}
                width={600}
            >
                <Form form={form} onFinish={handleSave} layout="vertical">
                    <Form.Item name="asset_class" label="资产大类">
                        <Select>
                            <Option value="权益 (Equity)">权益 (Equity)</Option>
                            <Option value="债券 (Bond)">债券 (Bond)</Option>
                            <Option value="QDII (Overseas)">QDII (Overseas)</Option>
                            <Option value="货币 (Money Market)">货币 (Money Market)</Option>
                            <Option value="混合 (Hybrid)">混合 (Hybrid)</Option>
                        </Select>
                    </Form.Item>

                    <div className="grid grid-cols-2 gap-4">
                        <Form.Item name="strategy" label="投资策略">
                            <Select>
                                <Option value="主动管理 (Active)">主动管理</Option>
                                <Option value="被动指数 (Passive Index)">被动指数</Option>
                                <Option value="增强指数 (Enhanced Index)">增强指数</Option>
                            </Select>
                        </Form.Item>
                        <Form.Item name="sub_type" label="细分风格">
                            <Input placeholder="如：纯债、红利、宽基" />
                        </Form.Item>
                    </div>

                    <Form.Item name="themes" label="主题/赛道 (多选)">
                        <Select mode="tags" placeholder="输入或选择主题">
                            <Option value="AI/科技">AI/科技</Option>
                            <Option value="医药健康">医药健康</Option>
                            <Option value="大消费">大消费</Option>
                            <Option value="新能源/碳中和">新能源</Option>
                            <Option value="军工/高端制造">军工</Option>
                            <Option value="金融地产">金融地产</Option>
                            <Option value="红利低波">红利低波</Option>
                        </Select>
                    </Form.Item>

                    <div className="p-4 bg-gray-50 rounded mb-4">
                        <Text type="secondary" className="block mb-2"><InfoCircleOutlined /> 指数/QDII 专属字段</Text>
                        <div className="grid grid-cols-2 gap-4">
                            <Form.Item name="index_target" label="跟踪标的 (指数基)">
                                <Select allowClear>
                                    <Option value="沪深指数">沪深指数</Option>
                                    <Option value="行业主题">行业主题</Option>
                                    <Option value="大盘指数">大盘指数</Option>
                                    <Option value="中小盘指数">中小盘指数</Option>
                                    <Option value="海外指数">海外指数</Option>
                                </Select>
                            </Form.Item>
                            <Form.Item name="qdii_category" label="QDII 分类">
                                <Select allowClear>
                                    <Option value="美国股票">美国股票</Option>
                                    <Option value="全球股票">全球股票</Option>
                                    <Option value="亚太股票">亚太股票</Option>
                                    <Option value="大中华区股票">大中华区股票</Option>
                                    <Option value="商品">商品(黄金/油)</Option>
                                </Select>
                            </Form.Item>
                        </div>
                    </div>
                </Form>
            </Modal>
        </div>
    );
};

export default AdminFunds;
