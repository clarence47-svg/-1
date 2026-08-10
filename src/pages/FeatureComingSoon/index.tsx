import { Button, Result } from 'antd'
import { useNavigate } from 'react-router-dom'

export const FeatureComingSoon = () => {
  const navigate = useNavigate()

  return (
    <div className="page-card coming-soon-card">
      <Result
        status="info"
        title="功能开发中"
        subTitle="当前阶段仅开放管理员工作台，该业务模块已预留路由入口。"
        extra={
          <Button type="primary" onClick={() => navigate('/dashboard')}>
            返回工作台
          </Button>
        }
      />
    </div>
  )
}
