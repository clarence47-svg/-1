import React from 'react'
import ReactDOM from 'react-dom/client'
import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import 'antd/dist/reset.css'
import './styles/global.css'
import { router } from './router'
import { enableMocking } from './mock'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
})

const startApplication = async (): Promise<void> => {
  await enableMocking()

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ConfigProvider
        locale={zhCN}
        theme={{
          token: {
            colorPrimary: '#246bfd',
            colorInfo: '#246bfd',
            colorBgLayout: '#f4f7fb',
            colorText: '#1d2939',
            colorTextSecondary: '#667085',
            borderRadius: 10,
            fontFamily:
              "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
          },
          components: {
            Button: {
              controlHeight: 42,
              fontWeight: 500,
            },
            Card: {
              paddingLG: 20,
            },
            Menu: {
              itemHeight: 46,
              itemBorderRadius: 8,
            },
            Table: {
              headerBg: '#f8fafc',
              headerColor: '#475467',
            },
          },
        }}
      >
        <AntdApp>
          <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
          </QueryClientProvider>
        </AntdApp>
      </ConfigProvider>
    </React.StrictMode>,
  )
}

void startApplication()
