import { useNavigate, useParams } from 'react-router-dom'
import { ChartStudio } from '../components/chart/ChartStudio'

export function ChartPage() {
  const symbol = (useParams().symbol ?? 'NEPSE').toUpperCase()
  const navigate = useNavigate()
  return <ChartStudio symbol={symbol} onSymbol={(next) => navigate(`/chart/${next}`)} />
}
