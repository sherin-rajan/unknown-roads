import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { createManagerPackage, getDestinationsForManager, getManagerPackage, getPackageCategoriesForManager, updateManagerPackage } from '../../services/managerService'

const initial = { name:'', description:'', main_destination:'', trip_mode:'private', group_type:'', duration_days:1, duration_nights:0, status:'upcoming', publication_status:'draft', cancellation_days_before:7, booking_cutoff_days:15, min_travellers:1, difficulty:'', highlights:'', inclusions:'', exclusions:'', category_ids:[], cover_image:null }
function ManagerPackageForm() {
  const { id } = useParams(); const edit = Boolean(id); const navigate = useNavigate()
  const [form,setForm]=useState(initial); const [destinations,setDestinations]=useState([]); const [categories,setCategories]=useState([]); const [loading,setLoading]=useState(true); const [saving,setSaving]=useState(false); const [error,setError]=useState('')
  useEffect(()=>{(async()=>{try{const [ds,cs]=await Promise.all([getDestinationsForManager(),getPackageCategoriesForManager()]);setDestinations(ds);setCategories(cs);if(edit){const p=await getManagerPackage(id);setForm({...initial,...p,main_destination:String(p.main_destination),category_ids:(p.categories||[]).map(c=>c.id),cover_image:null})}}catch(e){setError(e.response?.data?.detail||'Unable to load package form data.')}finally{setLoading(false)}})()},[id,edit])
  const change=e=>setForm(v=>({...v,[e.target.name]:e.target.value}))
  const toggleCategory=id=>setForm(v=>({...v,category_ids:v.category_ids.includes(id)?v.category_ids.filter(x=>x!==id):[...v.category_ids,id]}))
  const submit=async e=>{e.preventDefault();setSaving(true);setError('');try{const data=new FormData();Object.entries(form).forEach(([key,value])=>{if(key==='category_ids')value.forEach(v=>data.append(key,v));else if(value!==null&&value!==undefined)data.append(key,value)});const result=edit?await updateManagerPackage(id,data):await createManagerPackage(data);navigate(`/manager/packages/${result.id}`)}catch(e){const d=e.response?.data;setError(typeof d==='object'?Object.entries(d).map(([k,v])=>`${k}: ${Array.isArray(v)?v.join(', '):v}`).join(' | '):'Unable to save package.')}finally{setSaving(false)}}
  return <div className="app"><Navbar/><main className="manager-page manager-form-page"><Link className="manager-back-link" to="/manager/packages">← Back to Packages</Link><h1>{edit?'Edit Package':'Add New Package'}</h1>{loading?<p>Loading...</p>:<form className="manager-form" onSubmit={submit}>
    <label>Package Name<input name="name" value={form.name} onChange={change} required maxLength="200"/></label>
    <label>Description<textarea name="description" value={form.description} onChange={change} rows="5" required/></label>
    <div className="manager-form-grid"><label>Main Destination<select name="main_destination" value={form.main_destination} onChange={change} required><option value="">Select destination</option>{destinations.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label>
        Trip Mode
        <select
          name="trip_mode"
          value={form.trip_mode}
          onChange={(e) => {
            const tripMode = e.target.value

            setForm(v => ({
              ...v,
              trip_mode: tripMode,
              group_type: tripMode === 'group' ? v.group_type : ''
            }))
          }}
        >
          <option value="private">Private</option>
          <option value="group">Group</option>
        </select>
      </label>
      {form.trip_mode === 'group' && (
        <label>
          Group Type
          <select
            name="group_type"
            value={form.group_type}
            onChange={change}
            required
          >
            <option value="">Select group type</option>
            <option value="open_group">Open Group</option>
            <option value="student_group">Student Group</option>
          </select>
        </label>
      )}
      <label>Duration (days)<input type="number" min="1" name="duration_days" value={form.duration_days} onChange={change} required/></label>
      <label>Duration (nights)<input type="number" min="0" name="duration_nights" value={form.duration_nights} onChange={change} required/></label>
      <label>Package Status<select name="status" value={form.status} onChange={change}><option value="upcoming">Upcoming</option><option value="scheduled">Scheduled</option><option value="closed">Closed</option></select></label>
      <label>Publication<select name="publication_status" value={form.publication_status} onChange={change}><option value="draft">Draft</option><option value="published">Published</option></select></label>
      <label>Cancellation days before<input type="number" min="1" name="cancellation_days_before" value={form.cancellation_days_before} onChange={change}/></label>
      <label>Booking Cutoff (days before departure)<input type="number" min="0" name="booking_cutoff_days" value={form.booking_cutoff_days} onChange={change}/></label>
      <label>Minimum travellers<input type="number" min="1" name="min_travellers" value={form.min_travellers} onChange={change}/></label>
      <label>Cover Image<input type="file" name="cover_image" accept="image/*" onChange={e=>setForm(v=>({...v,cover_image:e.target.files[0]||null}))}/></label>
      <label>Difficulty<select name="difficulty" value={form.difficulty} onChange={change}><option value="">Not specified</option><option value="easy">Easy</option><option value="moderate">Moderate</option><option value="challenging">Challenging</option></select></label>
    </div>
    <fieldset><legend>Package Categories</legend><div className="manager-checkboxes">{categories.map(c=><label key={c.id}><input type="checkbox" checked={form.category_ids.includes(c.id)} onChange={()=>toggleCategory(c.id)}/>{c.name}</label>)}</div></fieldset>
    <label>Highlights (one per line)<textarea name="highlights" value={form.highlights} onChange={change}/></label><label>Inclusions (one per line)<textarea name="inclusions" value={form.inclusions} onChange={change}/></label><label>Exclusions (one per line)<textarea name="exclusions" value={form.exclusions} onChange={change}/></label>
    {error&&<p className="manager-error">{error}</p>}<div className="manager-form-actions"><button className="manager-primary-button" disabled={saving}>{saving?'Saving...':'Save Package'}</button><Link className="manager-secondary-button" to="/manager/packages">Cancel</Link></div>
  </form>}</main></div>
}
export default ManagerPackageForm
