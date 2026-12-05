import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { deleteManagerPackage, getManagerPackages } from '../../services/managerService'

const unwrap = (value) => value?.main_destination_name || value?.main_destination?.name || `Destination #${value?.main_destination}`
function ManagerPackages() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const [items, setItems] = useState([]); const [search, setSearch] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  const load = async () => { setLoading(true); setError(''); try { setItems(await getManagerPackages()) } catch (e) { setError(e.response?.data?.detail || 'Unable to load packages.') } finally { setLoading(false) } }
  useEffect(() => { load() }, [])
  const visible = useMemo(() => items.filter(p => (!status || p.publication_status === status) && `${p.name} ${unwrap(p)}`.toLowerCase().includes(search.toLowerCase())), [items, status, search])
  const remove = async (item) => { if (!window.confirm(`Delete package “${item.name}”? This cannot be undone.`)) return; try { await deleteManagerPackage(item.id); await load() } catch (e) { setError(e.response?.data?.detail || 'This package cannot be deleted. Check whether it has bookings or related records.') } }
  return <div className="app"><Navbar /><main className="manager-page">
    <div className="manager-page-heading"><div><p className="section-label">MANAGEMENT</p><h1>Package Management</h1><p>View, create and maintain all travel packages.</p></div><Link className="manager-primary-button" to="/manager/packages/new">+ Add Package</Link></div>
    <div className="manager-toolbar"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search packages..." /><select value={status} onChange={e=>setParams(e.target.value?{status:e.target.value}:{})}><option value="">All publication statuses</option><option value="published">Published</option><option value="draft">Draft</option></select></div>
    {error && <p className="manager-error">{error}</p>}{loading ? <p className="empty-message">Loading packages...</p> : visible.length===0 ? <p className="empty-message">No packages found.</p> : <div className="manager-table-wrap"><table className="manager-table"><thead><tr><th>Package</th><th>Destination</th><th>Duration</th><th>Trip Mode</th><th>Publication</th><th>Actions</th></tr></thead><tbody>{visible.map(p=><tr key={p.id}><td><strong>{p.name}</strong><small>Package #{p.id}</small></td><td>{unwrap(p)}</td><td>{p.duration_days} days / {p.duration_nights} nights</td><td>{p.trip_mode}</td><td><span className={`manager-status ${p.publication_status}`}>{p.publication_status}</span></td><td className="manager-actions"><Link to={`/manager/packages/${p.id}`}>Details</Link><Link to={`/manager/packages/${p.id}/edit`}>Edit</Link><button onClick={()=>remove(p)}>Delete</button></td></tr>)}</tbody></table></div>}
  </main></div>
}
export default ManagerPackages
