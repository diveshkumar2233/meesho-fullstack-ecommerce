import React,{useEffect,useState} from 'react';
import axios from 'axios';
import {Link} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
const api=process.env.REACT_APP_BACKEND_URL+'/api/addresses';
const fields={name:'Full name',phone:'Phone',email:'Email',address_line1:'Street address',address_line2:'Apartment (optional)',city:'City',state:'State',pincode:'PIN code'};
export default function Addresses(){
 const {user}=useAuth(),[rows,setRows]=useState([]),[draft,setDraft]=useState({}),[message,setMessage]=useState('');
 const load=()=>axios.get(api).then(r=>setRows(r.data)).catch(()=>setMessage('Address book could not load.'));
 useEffect(()=>{if(user)load();},[user]);
 async function save(e){e.preventDefault();try{if(draft.id)await axios.put(api+'/'+draft.id,draft);else await axios.post(api,draft);setDraft({});setMessage('Address saved.');await load();}catch{setMessage('Check your address and try again.');}}
 if(!user)return <Link to="/login">Sign in to manage addresses</Link>;
 return <section className="max-w-3xl mx-auto p-6"><h1 className="text-3xl font-semibold mb-4">Address book</h1>
 {rows.map(a=><article key={a.id} className="border rounded p-3 my-2"><strong>{a.name}</strong> · {a.address_line1}, {a.city} {a.pincode} <button onClick={()=>setDraft(a)}>Edit</button> <button onClick={async()=>{try{await axios.delete(api+'/'+a.id);await load();}catch{setMessage('Could not remove address.');}}}>Remove</button></article>)}
 <form onSubmit={save} className="grid gap-3 mt-4"><h2>{draft.id?'Edit address':'Add address'}</h2>{Object.entries(fields).map(([key,label])=><label key={key}>{label}<input className="border rounded p-2 w-full" type={key==='email'?'email':'text'} required={key!=='address_line2'} pattern={key==='pincode'?'[1-9][0-9]{5}':undefined} value={draft[key]||''} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}<button className="bg-purple-800 text-white p-2">Save address</button></form><p role="status">{message}</p></section>;
}
