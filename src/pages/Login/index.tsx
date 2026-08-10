import {
  CheckCircleFilled,
  FileDoneOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { App, Button, Checkbox, Form, Input, Typography } from 'antd'
import { useMutation } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'
import type { LoginRequest } from '../../types/auth'
import { login } from '../../api/auth'
import { getErrorMessage } from '../../utils/error'
import { saveAuth } from '../../utils/auth'
import './Login.css'

interface LoginFormValues extends LoginRequest {
  remember: boolean
}

interface LoginLocationState {
  from?: {
    pathname?: string
  }
}

export const LoginPage = () => {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const mutation = useMutation({ mutationFn: login })

  const submitLogin = async (values: LoginFormValues): Promise<void> => {
    try {
      const result = await mutation.mutateAsync({
        username: values.username.trim(),
        password: values.password,
      })
      saveAuth(result, values.remember)
      message.success('登录成功，欢迎回来')

      const state = location.state as LoginLocationState | null
      navigate(state?.from?.pathname ?? '/dashboard', { replace: true })
    } catch (error) {
      message.error(getErrorMessage(error, '登录失败，请检查账号信息'))
    }
  }

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="visual-grid" aria-hidden="true" />
        <div className="visual-orb visual-orb-one" aria-hidden="true" />
        <div className="visual-orb visual-orb-two" aria-hidden="true" />

        <div className="visual-content">
          <div className="visual-brand">
            <span className="visual-brand-icon"><FileDoneOutlined /></span>
            <span>OPM Enterprise</span>
          </div>
          <div className="visual-heading">
            <Typography.Title>订单生产管理系统</Typography.Title>
            <Typography.Paragraph>
              订单、生产、仓储、财务全流程协同管理
            </Typography.Paragraph>
          </div>
          <div className="visual-features">
            <span><CheckCircleFilled /> 全流程进度透明</span>
            <span><CheckCircleFilled /> 跨部门高效协同</span>
            <span><CheckCircleFilled /> 关键节点实时提醒</span>
          </div>
        </div>

        <div className="visual-footer">让订单交付更清晰、更及时、更可控</div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-card-heading">
            <span className="login-badge"><SafetyCertificateOutlined /></span>
            <Typography.Title level={2}>管理员登录</Typography.Title>
            <Typography.Paragraph>请输入账号信息进入管理工作台</Typography.Paragraph>
          </div>

          <Form<LoginFormValues>
            layout="vertical"
            requiredMark={false}
            initialValues={{ username: 'admin', remember: true }}
            onFinish={submitLogin}
            size="large"
          >
            <Form.Item
              label="用户名"
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input prefix={<UserOutlined />} placeholder="请输入用户名" autoComplete="username" />
            </Form.Item>

            <Form.Item
              label="密码"
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="请输入密码"
                autoComplete="current-password"
              />
            </Form.Item>

            <Form.Item name="remember" valuePropName="checked" className="remember-row">
              <Checkbox>记住登录状态</Checkbox>
            </Form.Item>

            <Button
              type="primary"
              htmlType="submit"
              block
              loading={mutation.isPending}
              className="login-button"
            >
              登录系统
            </Button>
          </Form>

          <div className="mock-account-tip">
            演示账号：<strong>admin</strong>
            <span />
            密码：<strong>123456</strong>
          </div>
        </div>

        <p className="login-copyright">© 2026 订单生产管理系统</p>
      </section>
    </main>
  )
}
