import {
  AccountBookOutlined,
  CustomerServiceOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  DownOutlined,
  FileDoneOutlined,
  ExperimentOutlined,
  HistoryOutlined,
  InboxOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SendOutlined,
  ToolOutlined,
  UsergroupAddOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { App, Avatar, Button, Dropdown, Layout, Menu, Typography } from 'antd'
import type { MenuProps } from 'antd'
import { useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ContractDetailProvider } from '../components/contracts/ContractDetailDrawer'
import { clearAuth, getAuthUser } from '../utils/auth'
import './AdminLayout.css'

const { Header, Sider, Content } = Layout

const navigationItems: Required<MenuProps>['items'] = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '工作台' },
  { key: '/orders', icon: <FileDoneOutlined />, label: '订单管理' },
  { key: '/technical-preparation', icon: <ExperimentOutlined />, label: '技术准备' },
  { key: '/production', icon: <ToolOutlined />, label: '生产管理' },
  { key: '/warehouse', icon: <InboxOutlined />, label: '仓库管理' },
  { key: '/shipping', icon: <SendOutlined />, label: '发货管理' },
  { key: '/receivables', icon: <CreditCardOutlined />, label: '收款管理' },
  { key: '/invoices', icon: <AccountBookOutlined />, label: '开票管理' },
  { key: '/after-sales', icon: <CustomerServiceOutlined />, label: '售后服务' },
  { key: '/personnel-management', icon: <UsergroupAddOutlined />, label: '人员管理' },
  { key: '/personnel-attendance', icon: <HistoryOutlined />, label: '考勤记录' },
  { key: '/salary', icon: <WalletOutlined />, label: '薪资管理' },
]

const pageTitles: Record<string, string> = {
  '/dashboard': '工作台',
  '/orders': '订单管理',
  '/technical-preparation': '技术准备',
  '/production': '生产管理',
  '/warehouse': '仓库管理',
  '/shipping': '发货管理',
  '/outbound': '发货管理',
  '/receivables': '收款管理',
  '/invoices': '开票管理',
  '/after-sales': '售后服务',
  '/personnel-management': '人员管理',
  '/personnel-attendance': '考勤记录',
  '/salary': '薪资管理',
}

export const AdminLayout = () => {
  const [collapsed, setCollapsed] = useState(false)
  const { modal } = App.useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const user = getAuthUser()
  const currentTitle = pageTitles[location.pathname] ?? '工作台'

  const currentDate = useMemo(
    () =>
      new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(new Date()),
    [],
  )

  const logout = (): void => {
    modal.confirm({
      title: '确认退出登录？',
      content: '退出后需要重新输入管理员账号。',
      okText: '退出登录',
      cancelText: '取消',
      onOk: () => {
        clearAuth()
        navigate('/login', { replace: true })
      },
    })
  }

  const accountMenu: MenuProps = {
    items: [
      {
        key: 'logout',
        label: '退出登录',
        icon: <LogoutOutlined />,
        danger: true,
        onClick: logout,
      },
    ],
  }

  return (
    <Layout className="admin-shell">
      <Sider
        width={232}
        collapsedWidth={76}
        collapsed={collapsed}
        trigger={null}
        className="admin-sider"
      >
        <div className="brand-block">
          <div className="brand-mark"><FileDoneOutlined /></div>
          {!collapsed && (
            <div className="brand-copy">
              <strong>订单生产</strong>
              <span>管理系统</span>
            </div>
          )}
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={navigationItems}
          onClick={({ key }) => navigate(key)}
          className="admin-menu"
        />
        <div className="sider-footer">{collapsed ? 'OPM' : 'OPM · 企业协同平台'}</div>
      </Sider>

      <Layout className="admin-main">
        <Header className="admin-header">
          <div className="header-leading">
            <Button
              type="text"
              className="collapse-button"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
            />
            <div>
              <Typography.Title level={4}>{currentTitle}</Typography.Title>
              <Typography.Text type="secondary">{currentDate}</Typography.Text>
            </div>
          </div>

          <Dropdown menu={accountMenu} placement="bottomRight" trigger={['click']}>
            <button className="account-trigger" type="button">
              <Avatar size={38} icon={<UserOutlined />} className="admin-avatar" />
              <span className="account-name">{user?.name ?? '系统管理员'}</span>
              <DownOutlined className="account-arrow" />
            </button>
          </Dropdown>
        </Header>

        <Content className="admin-content">
          <ContractDetailProvider>
            <Outlet />
          </ContractDetailProvider>
        </Content>
      </Layout>
    </Layout>
  )
}
