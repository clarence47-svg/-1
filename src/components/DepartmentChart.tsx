import { BarChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'
import type { DepartmentSummary } from '../types/dashboard'

echarts.use([BarChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

interface DepartmentChartProps {
  data: DepartmentSummary[]
}

export const DepartmentChart = ({ data }: DepartmentChartProps) => {
  const chartRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!chartRef.current) {
      return
    }

    const chart = echarts.init(chartRef.current)
    chart.setOption({
      animationDuration: 500,
      color: ['#4a82f7', '#e45858'],
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      legend: {
        top: 0,
        right: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: '#667085', fontSize: 12 },
      },
      grid: {
        top: 42,
        right: 10,
        bottom: 8,
        left: 6,
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        axisLabel: { color: '#98a2b3' },
        splitLine: { lineStyle: { color: '#eef2f7' } },
      },
      yAxis: {
        type: 'category',
        data: data.map((item) => item.department),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: '#475467', fontWeight: 500 },
      },
      series: [
        {
          name: '待处理',
          type: 'bar',
          data: data.map((item) => item.pending),
          barWidth: 12,
          itemStyle: { borderRadius: [0, 4, 4, 0] },
        },
        {
          name: '异常',
          type: 'bar',
          data: data.map((item) => item.abnormal),
          barWidth: 12,
          itemStyle: { borderRadius: [0, 4, 4, 0] },
        },
      ],
    })

    const resizeObserver = new ResizeObserver(() => chart.resize())
    resizeObserver.observe(chartRef.current)

    return () => {
      resizeObserver.disconnect()
      chart.dispose()
    }
  }, [data])

  return <div ref={chartRef} className="department-chart" role="img" aria-label="部门待办概览柱状图" />
}
