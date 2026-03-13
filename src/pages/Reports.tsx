
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, List, Typography, Tag, Drawer, Statistic, Row, Col, Spin, Empty, message, Collapse, Timeline, Table } from 'antd';
import { AreaChart, Area, ResponsiveContainer } from 'recharts'; // Add recharts for sparklines
import { FileTextOutlined, ReloadOutlined, HistoryOutlined, DeleteOutlined } from '@ant-design/icons';
import { supabase } from '../supabase/client';
import { useAuthStore } from '../store/authStore';
import { triggerRiskAnalysis } from '../services/riskTrigger';
import dayjs from 'dayjs';

const { Title, Paragraph, Text } = Typography;

// Mock data generator for sparklines (since real intraday tick data isn't in the report yet)
const generateSparkData = (trend: 'up' | 'down' | 'flat') => {
    const data = [];
    let val = 1.0;
    for (let i = 0; i < 20; i++) {
        const change = (Math.random() - 0.5) * 0.02 + (trend === 'up' ? 0.005 : trend === 'down' ? -0.005 : 0);
        val = val * (1 + change);
        data.push({ v: val });
    }
    return data;
};

const Reports: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [reports, setReports] = useState<any[]>([]);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const fetchReports = async () => {
    if (!user) return; // Add check here
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('risk_reports') // Correct table name: risk_reports, NOT reports
        .select('*')
        .eq('user_id', user?.id)
        .order('report_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReports(data || []);
    } catch (error: any) {
      // If table doesn't exist yet or other error, handle gracefully
      console.error('Fetch reports error:', error);
      // message.error('获取报告列表失败: ' + error.message); // Suppress initial error if table empty
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchReports();
    }
  }, [user]);

  const handleGenerateReport = async () => {
    if (!user) return;
    setGenerating(true);
    try {
      // Trigger the actual AI workflow
      const result = await triggerRiskAnalysis(user.id);
      
      if (!result.success) throw result.error;
      
      message.success('今日风险报告生成成功');
      fetchReports();
    } catch (error: any) {
      message.error('生成报告失败: ' + error.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteReport = async (reportId: string, e: React.MouseEvent) => {
      e.stopPropagation(); // Prevent opening the drawer
      if (!user) return;
      
      if (!window.confirm('确定要删除这份风险报告吗？此操作不可撤销。')) {
          return;
      }

      try {
          const { error } = await supabase
              .from('risk_reports')
              .delete()
              .eq('id', reportId)
              .eq('user_id', user.id); // Ensure RLS safety

          if (error) throw error;

          message.success('报告已删除');
          
          // If the deleted report was open in drawer, close it
          if (selectedReport?.id === reportId) {
              setDrawerVisible(false);
              setSelectedReport(null);
          }
          
          fetchReports();
      } catch (error: any) {
          message.error('删除失败: ' + error.message);
      }
  };

  const fetchLogs = async (reportId: string) => {
      setLogsLoading(true);
      const { data, error } = await supabase
          .from('ai_analysis_logs')
          .select('*')
          .eq('report_id', reportId)
          .order('created_at', { ascending: true });
          
      if (!error && data) {
          setLogs(data);
      }
      setLogsLoading(false);
  };

  const showReportDetail = (report: any) => {
    setSelectedReport(report);
    setDrawerVisible(true);
    fetchLogs(report.id);
  };

  const getRiskColor = (level: string) => {
    if (level === '风险偏低') return 'green';
    if (level === '风险适中') return 'orange';
    return 'red';
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <Title level={3}>风险分析报告</Title>
        <Button 
            type="primary" 
            icon={<ReloadOutlined />} 
            onClick={handleGenerateReport}
            loading={generating}
        >
          手动生成今日报告
        </Button>
      </div>

      <Card loading={loading}>
        {reports.length > 0 ? (
          <List
            itemLayout="horizontal"
            dataSource={reports}
            renderItem={(item) => (
              <List.Item
                actions={[
                    <Button type="link" onClick={() => showReportDetail(item)}>查看详情</Button>,
                    <Button 
                        type="text" 
                        danger 
                        icon={<DeleteOutlined />} 
                        onClick={(e) => handleDeleteReport(item.id, e)}
                    />
                ]}
              >
                <List.Item.Meta
                  avatar={<FileTextOutlined style={{ fontSize: 24, color: '#1890ff' }} />}
                  title={<Text strong>{dayjs(item.report_date).format('YYYY年MM月DD日')} 风险分析报告</Text>}
                  description={
                    <div>
                      <Tag color={getRiskColor(item.risk_level)}>
                        {item.risk_level || '风险评估中'}
                      </Tag>
                      <Text type="secondary" className="ml-2">
                        生成时间: {dayjs(item.created_at).format('HH:mm:ss')}
                      </Text>
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        ) : (
          <Empty description="暂无报告，请点击右上角生成" />
        )}
      </Card>

      <Drawer
        title="报告详情"
        placement="right"
        width={720}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
      >
        {selectedReport && (
          <div className="space-y-6">
            <div className="text-center p-4 bg-gray-50 rounded-lg">
                <Title level={4}>{dayjs(selectedReport.report_date).format('YYYY年MM月DD日')} 风险评估</Title>
                <Statistic 
                    title="综合风险评分" 
                    value={selectedReport.total_risk_score} 
                    precision={1}
                    valueStyle={{ color: getRiskColor(selectedReport.risk_level) }} 
                    suffix="/ 100"
                />
                <Tag color={getRiskColor(selectedReport.risk_level)} className="mt-2 text-lg px-4 py-1">
                    {selectedReport.risk_level}
                </Tag>
            </div>

            {/* Performance Summary (New) */}
            {selectedReport.content?.performance_summary && (
                <Card title="今日市场与持仓表现概要" size="small" className="border-blue-200 shadow-sm">
                    <Row gutter={[16, 16]}>
                        <Col span={12}>
                            <Card type="inner" title="市场大盘" size="small">
                                <Paragraph className="mb-0 text-sm">
                                    {selectedReport.content.performance_summary.market_overview || "暂无数据"}
                                </Paragraph>
                            </Card>
                        </Col>
                        <Col span={12}>
                            <Card type="inner" title="我的持仓" size="small">
                                <Paragraph className="mb-0 text-sm">
                                    {selectedReport.content.performance_summary.portfolio_overview || "暂无数据"}
                                </Paragraph>
                            </Card>
                        </Col>
                    </Row>
                    <div className="mt-4 flex gap-4">
                        <div className="flex-1 p-2 bg-red-50 rounded border border-red-100">
                            <Text type="danger" strong>上涨基金 🔥</Text>
                            <ul className="list-disc list-inside text-xs mt-1 text-gray-600">
                                {selectedReport.content.performance_summary.top_gainers?.map((f: string, i: number) => (
                                    <li key={i}>{f}</li>
                                )) || <li>暂无</li>}
                            </ul>
                        </div>
                        <div className="flex-1 p-2 bg-green-50 rounded border border-green-100">
                            <Text type="success" strong>下跌基金 📉</Text>
                            <ul className="list-disc list-inside text-xs mt-1 text-gray-600">
                                {selectedReport.content.performance_summary.top_losers?.map((f: string, i: number) => (
                                    <li key={i}>{f}</li>
                                )) || <li>暂无</li>}
                            </ul>
                        </div>
                    </div>
                </Card>
            )}

            {/* Intraday NAV Table (New) - Display only if available */}
            {selectedReport.content?.intraday_nav_table && selectedReport.content.intraday_nav_table.length > 0 && (
                <Card title="今日实时净值估算 (AI 联网监测)" size="small" className="border-blue-200 shadow-sm">
                    <Table 
                        dataSource={selectedReport.content.intraday_nav_table} 
                        pagination={false} 
                        size="small"
                        rowKey="code"
                        columns={[
                            { title: '基金', dataIndex: 'name', width: 140, render: (t, r: any) => <span>{t} <span className="text-xs text-gray-400 block">{r.code}</span></span> },
                            { 
                                title: '趋势 (模拟)', 
                                width: 100,
                                render: (_, record: any) => {
                                    const change = parseFloat(record.est_change?.replace('%', '') || '0');
                                    const color = change > 0 ? '#cf1322' : '#3f8600';
                                    const data = generateSparkData(change > 0 ? 'up' : change < 0 ? 'down' : 'flat');
                                    
                                    return (
                                        <div style={{ width: 80, height: 30 }}>
                                            <ResponsiveContainer width="100%" height="100%">
                                                <AreaChart data={data}>
                                                    <Area type="monotone" dataKey="v" stroke={color} fill={color} fillOpacity={0.1} strokeWidth={1.5} isAnimationActive={false} />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        </div>
                                    );
                                }
                            },
                            { title: '估值', dataIndex: 'est_nav', width: 80 },
                            { 
                                title: '涨跌幅', 
                                dataIndex: 'est_change', 
                                align: 'right',
                                render: (text: string) => {
                                    const val = parseFloat(text?.replace('%', ''));
                                    const color = val > 0 ? '#cf1322' : (val < 0 ? '#3f8600' : '#333');
                                    return <span style={{ color, fontWeight: 'bold' }}>{text}</span>;
                                }
                            },
                            { title: '更新时间', dataIndex: 'time', align: 'right', className: 'text-gray-400 text-xs' }
                        ]}
                    />
                    <div className="mt-2 text-xs text-gray-400 text-right">
                        * 数据来源于互联网实时搜索，趋势图为日内模拟示意。
                    </div>
                </Card>
            )}

            {/* Geopolitical Deep Dive Section (New) */}
            {selectedReport.content?.geopolitical_deep_dive && (
                <Card title="地缘政治深度透视" size="small" className="border-l-4 border-l-red-500">
                    <Paragraph>
                        {selectedReport.content.geopolitical_deep_dive}
                    </Paragraph>
                </Card>
            )}

            {/* Executive Summary */}
            <Card title="执行摘要" size="small">
                <Paragraph>
                    {selectedReport.content?.executive_summary || selectedReport.content?.summary || "暂无摘要"}
                </Paragraph>
            </Card>

            {/* Detailed Analysis Tabs/Sections */}
            <Card title="详细风险拆解" size="small">
                {selectedReport.content?.risk_breakdown ? (
                    <List
                        dataSource={Object.entries(selectedReport.content.risk_breakdown)}
                        renderItem={([key, value]: [string, any]) => {
                            // Translate keys to Chinese
                            const keyMap: Record<string, string> = {
                                "macro_risk": "宏观环境风险",
                                "industry_risk": "行业主题风险",
                                "holdings_risk": "持仓组合风险",
                                "manager_risk": "基金经理风险"
                            };
                            const displayKey = keyMap[key] || key;
                            
                            // Handle object value (some agents might return complex objects)
                            const displayValue = typeof value === 'string' 
                                ? value 
                                : value.summary || JSON.stringify(value);

                            return (
                                <List.Item>
                                    <List.Item.Meta
                                        title={<Text strong>{displayKey}</Text>}
                                        description={displayValue}
                                    />
                                </List.Item>
                            );
                        }}
                    />
                ) : (
                    <Empty description="暂无详细数据" />
                )}
            </Card>

            {/* Recommendations */}
            <Card title="行动建议" size="small">
                {selectedReport.content?.recommendations && selectedReport.content.recommendations.length > 0 ? (
                    <List
                        dataSource={selectedReport.content.recommendations}
                        renderItem={(item: string) => (
                            <List.Item>
                                <Text>• {item}</Text>
                            </List.Item>
                        )}
                    />
                ) : (
                    <Empty description="暂无建议" />
                )}
            </Card>

            {/* Disclaimer Module */}
            <div className="p-4 bg-gray-100 rounded text-xs text-gray-500 border border-gray-200">
                <p className="mb-1 font-bold">免责声明：</p>
                <p>{selectedReport.content?.disclaimer || "本报告仅供参考，不构成任何投资建议。市场有风险，投资需谨慎。"}</p>
            </div>

            {/* AI Process Logs (New) */}
            <Collapse 
                ghost 
                items={[{
                    key: '1',
                    label: <span className="text-gray-500"><HistoryOutlined /> AI 思考与分析全过程日志</span>,
                    children: (
                        <div className="max-h-96 overflow-y-auto">
                            {logsLoading ? <Spin /> : (
                                <Timeline
                                    items={logs.map(log => ({
                                        color: log.log_level === 'error' ? 'red' : 'blue',
                                        children: (
                                            <div className="mb-4">
                                                <div className="font-bold text-xs text-gray-500">
                                                    {dayjs(log.created_at).format('HH:mm:ss')} - {log.agent_name} [{log.step_name}]
                                                </div>
                                                <div className="text-sm mt-1 bg-gray-50 p-2 rounded border border-gray-100 font-mono whitespace-pre-wrap">
                                                    {log.output_content ? (
                                                        typeof log.output_content === 'string' && log.output_content.startsWith('{') ? 
                                                            "JSON Result Generated (Click to view raw data if needed)" : 
                                                            log.output_content.substring(0, 300) + (log.output_content.length > 300 ? '...' : '')
                                                    ) : (
                                                        <span className="text-gray-400">Input Prompt: {log.input_context?.substring(0, 100)}...</span>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    }))}
                                />
                            )}
                        </div>
                    )
                }]}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default Reports;
