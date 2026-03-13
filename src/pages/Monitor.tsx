
import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Table, Typography, Switch, Spin, Button, Modal } from 'antd';
import { Pie } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { supabase } from '../supabase/client';
import { useAuthStore } from '../store/authStore';

ChartJS.register(ArcElement, Tooltip, Legend);

const { Title } = Typography;

const Monitor: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [holdings, setHoldings] = useState<any[]>([]);
  const [showReturnRate, setShowReturnRate] = useState(false);
  const { user } = useAuthStore();

  const [isFullscreen, setIsFullscreen] = useState(false);

  const fetchMonitorData = async () => {
    setLoading(true);
    try {
      // Fetch holdings with fund info
      // Use fund_catalog for latest NAV (cached/crawled)
      // Note: We need to join with fund_catalog. However, Supabase generic join might be tricky if FK is not set up perfectly or if we want to prioritize catalog.
      // Strategy: Fetch holdings first, then fetch catalog info for these codes.
      
      const { data: holdingsData, error } = await supabase
        .from('holdings')
        .select(`
          *,
          funds (
            name,
            fund_type,
            nav
          )
        `)
        .eq('user_id', user?.id);

      if (error) throw error;

      // Fetch latest NAV from fund_catalog for these holdings
      const codes = holdingsData.map((h: any) => h.fund_code);
      const { data: catalogData } = await supabase
        .from('fund_catalog')
        .select('code, latest_nav, daily_growth')
        .in('code', codes);
        
      const catalogMap = new Map();
      catalogData?.forEach((c: any) => {
          catalogMap.set(c.code, c);
      });

      const updatedData = holdingsData.map((item: any) => {
          const catalogItem = catalogMap.get(item.fund_code);
          
          // Use Catalog NAV if available, else Fund NAV, else 0
          const currentNav = catalogItem?.latest_nav || item.funds.nav || 0;
          const dailyGrowth = catalogItem?.daily_growth || 0; // Use crawled growth
          
          const currentValue = currentNav * item.shares;
          const returnRate = item.cost_price > 0 
                ? (currentNav - item.cost_price) / item.cost_price 
                : 0;
          
          return {
              ...item,
              fund_name: item.funds.name,
              current_nav: currentNav,
              current_value: currentValue,
              return_rate: returnRate,
              day_change: dailyGrowth / 100, // DB stores percentage (e.g. 1.5), frontend expects decimal (0.015) or adjust display
          };
      });

      setHoldings(updatedData);
    } catch (error) {
      console.error('Error fetching monitor data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchMonitorData();
      const interval = setInterval(fetchMonitorData, 60000); // Update every minute
      return () => clearInterval(interval);
    }
  }, [user]);

  const totalValue = holdings.reduce((sum, item) => sum + item.current_value, 0);
  const totalCost = holdings.reduce((sum, item) => sum + (item.cost_price * item.shares), 0);
  const totalReturn = totalValue - totalCost;
  const totalReturnRate = totalCost > 0 ? totalReturn / totalCost : 0;
  
  // Calculate Today's Return
  // daily_return = previous_nav * daily_growth% * shares
  // OR: current_value - (current_value / (1 + daily_growth%))
  const todayReturn = holdings.reduce((sum, item) => {
      // item.day_change is e.g. 0.015 for 1.5%
      // previous_value = current_value / (1 + day_change)
      // gain = current_value - previous_value
      const dayChange = item.day_change || 0;
      const previousValue = item.current_value / (1 + dayChange);
      return sum + (item.current_value - previousValue);
  }, 0);
  const todayReturnRate = (totalValue - todayReturn) > 0 ? todayReturn / (totalValue - todayReturn) : 0;

  // Chart Data Preparation (Top 10 + Others)
  const sortedHoldings = [...holdings].sort((a, b) => b.current_value - a.current_value);
  const topHoldings = sortedHoldings.slice(0, 10);
  const otherHoldings = sortedHoldings.slice(10);
  const otherValue = otherHoldings.reduce((sum, item) => sum + item.current_value, 0);
  
  const displayHoldings = otherValue > 0 
    ? [...topHoldings, { fund_name: '其他', current_value: otherValue }] 
    : topHoldings;

  const chartData = {
    labels: displayHoldings.map(h => h.fund_name),
    datasets: [
      {
        label: '持仓市值',
        data: displayHoldings.map(h => h.current_value),
        backgroundColor: [
          '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', 
          '#FF9F40', '#E7E9ED', '#71B37C', '#E6B0AA', '#D7BDE2', '#CCD1D1'
        ],
        borderWidth: 1,
      },
    ],
  };
  
  // Fullscreen chart uses ALL holdings
  const fullChartData = {
      labels: sortedHoldings.map(h => h.fund_name),
      datasets: [{
          label: '持仓市值',
          data: sortedHoldings.map(h => h.current_value),
          backgroundColor: sortedHoldings.map((_, i) => `hsl(${i * 30}, 70%, 50%)`),
          borderWidth: 1,
      }]
  };

  const columns = [
    {
      title: '基金名称',
      dataIndex: 'fund_name',
      key: 'fund_name',
    },
    {
      title: '估算净值',
      dataIndex: 'current_nav',
      key: 'current_nav',
      render: (val: number) => val.toFixed(4),
    },
    {
      title: '日涨跌幅',
      dataIndex: 'day_change',
      key: 'day_change',
      render: (val: number) => {
        const color = val >= 0 ? 'red' : 'green';
        return <span style={{ color }}>{(val * 100).toFixed(2)}%</span>;
      },
    },
    {
        title: showReturnRate ? '持有收益率' : '持有收益',
        key: 'return',
        render: (_: any, record: any) => {
            const val = showReturnRate ? record.return_rate : (record.current_value - record.cost_price * record.shares);
            const color = val >= 0 ? 'red' : 'green';
            return (
                <span style={{ color }}>
                    {showReturnRate ? `${(val * 100).toFixed(2)}%` : `¥${val.toFixed(2)}`}
                </span>
            );
        }
    }
  ];

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <Title level={3}>实时监控</Title>
        <div className="flex items-center gap-2">
            <span>显示收益率</span>
            <Switch checked={showReturnRate} onChange={setShowReturnRate} />
        </div>
      </div>

      <Row gutter={16} className="mb-6">
        <Col span={6}>
          <Card className="h-full">
            <Statistic title="实时总市值" value={totalValue} precision={2} prefix="¥" />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="h-full">
            <Statistic 
                title="总收益" 
                value={totalReturn} 
                precision={2} 
                valueStyle={{ color: totalReturn >= 0 ? '#cf1322' : '#3f8600' }} 
                prefix="¥" 
            />
            <div className="mt-2 text-xs text-gray-500">
                收益率: <span className={totalReturnRate >= 0 ? "text-red-500" : "text-green-500"}>{(totalReturnRate * 100).toFixed(2)}%</span>
            </div>
          </Card>
        </Col>
        <Col span={6}>
            <Card className="h-full">
                <Statistic 
                    title="今日收益" 
                    value={todayReturn} 
                    precision={2} 
                    valueStyle={{ color: todayReturn >= 0 ? '#cf1322' : '#3f8600' }} 
                    prefix="¥" 
                />
                <div className="mt-2 text-xs text-gray-500">
                    收益率: <span className={todayReturnRate >= 0 ? "text-red-500" : "text-green-500"}>{(todayReturnRate * 100).toFixed(2)}%</span>
                </div>
            </Card>
        </Col>
        <Col span={6}>
          <Card className="h-full">
            <Statistic 
                title="总收益率" 
                value={totalReturnRate * 100} 
                precision={2} 
                valueStyle={{ color: totalReturnRate >= 0 ? '#cf1322' : '#3f8600' }} 
                suffix="%" 
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={16}>
          <Card title="持仓实时表现" className="h-full">
            {loading ? <Spin /> : <Table columns={columns} dataSource={holdings} rowKey="id" pagination={false} />}
          </Card>
        </Col>
        <Col span={8}>
          <Card title="持仓分布" extra={<Button type="link" size="small" onClick={() => setIsFullscreen(true)}>查看详情</Button>} className="h-full">
             <div className="flex flex-col items-center">
                <div style={{ width: '100%', maxWidth: '350px' }}>
                    <Pie data={chartData} options={{ 
                        maintainAspectRatio: false,
                        plugins: { 
                            legend: { 
                                position: 'bottom', 
                                labels: { 
                                    boxWidth: 10,
                                    padding: 15,
                                    font: { size: 11 },
                                    // Custom formatter to show truncated name if too long, or use tooltip
                                } 
                            } 
                        } 
                    }} height={350} />
                </div>
             </div>
          </Card>
        </Col>
      </Row>

      <Modal
        title="持仓分布详情"
        open={isFullscreen}
        onCancel={() => setIsFullscreen(false)}
        footer={null}
        width="90%"
        style={{ top: 20 }}
        bodyStyle={{ height: '80vh', overflow: 'auto' }}
      >
          <div className="flex justify-center h-full">
              <div style={{ width: '100%', maxWidth: '800px' }}>
                <Pie data={fullChartData} options={{ 
                    maintainAspectRatio: false,
                    plugins: { 
                        legend: { position: 'right' } 
                    } 
                }} />
              </div>
          </div>
      </Modal>
    </div>
  );
};

export default Monitor;
