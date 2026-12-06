import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import axios from 'axios';
import {useAuth} from './AuthContext';
import {toast} from '../hooks/use-toast';

const CartContext=createContext();
const url=process.env.REACT_APP_BACKEND_URL+'/api/basket';
function sessionHeaders(){
  let guest=localStorage.getItem('guestBasket');
  if(!guest){guest=crypto.randomUUID();localStorage.setItem('guestBasket',guest);}
  const token=localStorage.getItem('token');
  return {'X-Guest-Cart':guest,Authorization:token?'Bearer '+token:undefined};
}
export function CartProvider({children}){
  const {user,loading}=useAuth();
  const [items,setItems]=useState({cart:[],wishlist:[]});
  const [basketLoading,setLoading]=useState(true);
  const epoch=useRef(0);
  const queue=useRef(Promise.resolve());
  useEffect(()=>{
    const identity=++epoch.current;
    if(loading)return;
    setItems({cart:[],wishlist:[]});setLoading(true);
    queue.current=axios.get(url,{headers:sessionHeaders()}).then(r=>{if(epoch.current===identity)setItems(r.data);})
      .catch(()=>toast({title:'Basket could not load',description:'Check the API connection and refresh.'}))
      .finally(()=>{if(epoch.current===identity)setLoading(false);});
    return ()=>{epoch.current++;};
  },[user?.id,loading]);
  function change(body){
    const identity=epoch.current,headers=sessionHeaders();
    queue.current=queue.current.then(async()=>{
      if(identity!==epoch.current)return;
      const r=await axios.post(url,body,{headers});
      if(identity===epoch.current)setItems(r.data);
      return true;
    }).catch(e=>{toast({title:'Basket update failed',description:e.response?.data?.detail || 'Try again.'});return false;});
    return queue.current;
  }
  const row=(kind,action,product_id,size,color,quantity=1)=>change({kind,action,product_id,size:size||'',color:color||'',quantity});
  const {cart,wishlist}=items;
  return <CartContext.Provider value={{cart,wishlist,basketLoading,
    addToCart:(p,q=1,s,c)=>row('cart','add',p.id,s||p.sizes?.[0],c||p.colors?.[0],q),
    removeFromCart:(id,s,c)=>row('cart','remove',id,s,c),
    updateQuantity:(id,q,s,c)=>row('cart',q?'set':'remove',id,s,c,q||1),
    clearCart:()=>change({kind:'cart',action:'clear'}),
    addToWishlist:p=>row('wishlist','add',p.id),removeFromWishlist:id=>row('wishlist','remove',id),
    isInWishlist:id=>wishlist.some(p=>p.id===id),
    getCartCount:()=>cart.reduce((n,p)=>n+p.quantity,0),
    getCartTotal:()=>cart.reduce((n,p)=>n+p.quantity*p.price,0)
  }}>{children}</CartContext.Provider>;
}
export const useCart=()=>useContext(CartContext);

