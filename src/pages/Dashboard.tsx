
import React, { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { Button, Layout, Menu, Typography, Card, Row, Col, Statistic, Dropdown, Avatar } from 'antd';
import {
  DashboardOutlined,
  FundOutlined,
  LineChartOutlined,
  FileTextOutlined,
  SettingOutlined,
  LogoutOutlined,
  UserOutlined,
  RobotOutlined,
  DownOutlined,
  TagsOutlined
} from '@ant-design/icons';
import { useNavigate, Outlet, useLocation } from 'react-router-dom';

const { Header, Sider, Content } = Layout;
const { Title } = Typography;

import { logUserAction } from '../services/userLogger';
import { supabase } from '../supabase/client';
import { RiskAnalysisService } from '../services/riskAnalysisService';

const Dashboard: React.FC = () => {
  const { user, signOut } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [totalValue, setTotalValue] = useState(0);
  const [todayPnL, setTodayPnL] = useState(0);
  const [riskScore, setRiskScore] = useState(0);

  React.useEffect(() => {
      if (user) {
          logUserAction(user.id, 'page_view', { path: location.pathname });
          fetchDashboardData();
      }
  }, [location.pathname, user]);

  const fetchDashboardData = async () => {
      if (!user) return;
      
      try {
          // 1. Fetch Portfolio Data
          const { data: holdings } = await supabase
            .rpc('get_portfolio_with_latest_values', { p_user_id: user.id });
            
          if (holdings) {
              const total = holdings.reduce((sum: number, h: any) => sum + h.current_value, 0);
              const pnl = holdings.reduce((sum: number, h: any) => {
                  // daily_growth is percentage (e.g. 1.5), so need to divide by 100
                  // previous_value = current_value / (1 + daily_growth/100)
                  // gain = current_value - previous_value
                  const growth = (h.daily_growth || 0) / 100;
                  const prev = h.current_value / (1 + growth);
                  return sum + (h.current_value - prev);
              }, 0);
              
              setTotalValue(total);
              setTodayPnL(pnl);
          }
          
          // 2. Fetch Risk Score
          const score = await RiskAnalysisService.getLatestRiskScore(user.id);
          setRiskScore(score || 0);
          
      } catch (error) {
          console.error("Dashboard fetch error:", error);
      }
  };

  const handleSignOut = async () => {
    if (user) {
        logUserAction(user.id, 'login', { action: 'logout' }); // Log logout
    }
    await signOut();
    navigate('/');
  };

  const menuItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: '总览' },
    { key: '/dashboard/portfolio', icon: <FundOutlined />, label: '持仓管理' },
    { key: '/dashboard/monitor', icon: <LineChartOutlined />, label: '实时监控' },
    { key: '/dashboard/reports', icon: <FileTextOutlined />, label: '风险报告' },
    { key: '/dashboard/ai-config', icon: <RobotOutlined />, label: 'AI 模型配置' },
    { key: '/dashboard/admin/funds', icon: <TagsOutlined />, label: '基金标签管理' },
    { key: '/dashboard/settings', icon: <SettingOutlined />, label: '个人设置' },
  ];

  const renderContent = () => {
    if (location.pathname === '/dashboard') {
      return (
        <div className="p-6">
          <Title level={2}>欢迎回来, {user?.email}</Title>
          <Row gutter={16} className="mt-6">
            <Col span={8}>
              <Card>
                <Statistic title="总持仓市值" value={totalValue} precision={2} prefix="¥" />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic title="今日盈亏" value={todayPnL} precision={2} valueStyle={{ color: todayPnL >= 0 ? '#cf1322' : '#3f8600' }} prefix="¥" />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic title="风险评分" value={riskScore} suffix="/ 100" />
              </Card>
            </Col>
          </Row>
          
          <Row gutter={16} className="mt-6">
            <Col span={24}>
              <Card title="最新动态">
                <p>暂无最新动态...</p>
              </Card>
            </Col>
          </Row>
        </div>
      );
    }
    return <Outlet />;
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible breakpoint="lg">
        <div className="h-16 m-4 bg-white/20 rounded flex items-center justify-center">
          <span className="text-white font-bold text-lg">银仓</span>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
        <div className="absolute bottom-4 w-full px-4">
          {/* Logout moved to top header dropdown to avoid obstruction by chat widget */}
        </div>
      </Sider>
      <Layout>
        <Header style={{ padding: 0, background: '#fff' }} className="flex justify-end items-center px-6 shadow-sm">
          <Dropdown 
            menu={{ 
                items: [
                    {
                        key: 'profile',
                        label: '个人设置',
                        icon: <SettingOutlined />,
                        onClick: () => navigate('/dashboard/settings')
                    },
                    {
                        key: 'logout',
                        label: '退出登录',
                        icon: <LogoutOutlined />,
                        danger: true,
                        onClick: handleSignOut
                    }
                ] 
            }}
          >
            <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 px-3 py-2 rounded transition-colors">
                <Avatar icon={<UserOutlined />} size="small" />
                <span>{user?.email}</span>
                <DownOutlined style={{ fontSize: '10px', color: '#999' }} />
            </div>
          </Dropdown>
        </Header>
        <Content style={{ margin: '16px' }}>
          <div style={{ padding: 24, minHeight: 360, background: '#fff', borderRadius: '8px' }}>
            {renderContent()}
          </div>
        </Content>
      </Layout>
    </Layout>
  );
};

export default Dashboard;
