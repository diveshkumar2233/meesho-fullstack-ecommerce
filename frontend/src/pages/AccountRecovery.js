import React,{useState} from 'react';
import axios from 'axios';
import {Link} from 'react-router-dom';
export default function AccountRecovery(){
 const [purpose,setPurpose]=useState('reset'),[email,setEmail]=useState(''),[code,setCode]=useState(''),[password,setPassword]=useState('');
 const [sent,setSent]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e){
  e.preventDefault();setBusy(true);
  try{const url=process.env.REACT_APP_BACKEND_URL+'/api/auth/challenge/'+purpose;
   if(sent){await axios.post(url+'/confirm',{email,code,password});setMessage(purpose==='reset'?'Password updated. You can sign in.':'Email verified.');setCode('');setPassword('');setSent(false);}
   else{const r=await axios.post(url,{email});setMessage(r.data.message);setSent(true);}
  }catch(e){const detail=e.response?.data?.detail;setMessage(typeof detail==='string'?detail:'Unable to complete the request.');}finally{setBusy(false);}
 }
 return <section className="mx-auto max-w-md px-5 py-12"><h1 className="text-2xl font-semibold">Account verification</h1><form className="grid gap-3 my-5" onSubmit={submit}>
 <label>Action<select disabled={sent} value={purpose} onChange={e=>setPurpose(e.target.value)}><option value="reset">Reset password</option><option value="verify">Verify email</option></select></label>
 <label>Email<input className="border p-2 w-full" type="email" required disabled={sent} value={email} onChange={e=>setEmail(e.target.value)}/></label>
 {sent && <label>Six-digit code<input className="border p-2 w-full" required pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value)}/></label>}
 {sent && purpose==='reset' && <label>New password<input className="border p-2 w-full" type="password" minLength={10} required value={password} onChange={e=>setPassword(e.target.value)}/></label>}
 <button disabled={busy} className="bg-purple-800 text-white rounded p-2">{sent?'Confirm code':'Send sandbox code'}</button></form><p role="status">{message}</p><Link to="/login">Back to sign in</Link></section>;
}
