import axios from 'axios';
const api=process.env.REACT_APP_BACKEND_URL+'/api/payments/razorpay/';
let scriptReady;
function loadCheckout(){
  if(window.Razorpay)return Promise.resolve();
  if(!scriptReady)scriptReady=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';
    script.onload=resolve;script.onerror=()=>{scriptReady=null;script.remove();reject(new Error('Razorpay Checkout could not load'));};
    document.head.appendChild(script);
  });
  return scriptReady;
}
export async function payInSandbox(order){
  if(order.payment_status==='completed')return;
  await loadCheckout();
  const {data}=await axios.post(api+order.id+'/session');
  const proof=await new Promise((resolve,reject)=>{
    const checkout=new window.Razorpay({...data,name:'Portfolio store · Test Mode',description:'Educational sandbox order',
      handler:resolve,modal:{ondismiss:()=>reject(new Error('Sandbox checkout closed. Your order is pending.'))}});
    checkout.on('payment.failed',()=>{checkout.close();reject(new Error('Sandbox payment failed. You can retry.'));});
    checkout.open();
  });
  await axios.post(api+order.id+'/confirm',proof);
}
