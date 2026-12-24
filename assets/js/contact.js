(function(){
  const form=document.getElementById('contact-form');
  if(!form)return;
  const status=document.getElementById('form-status');
  const started=document.getElementById('contact-started-at');
  const button=form.querySelector('button[type="submit"]');
  const params=new URLSearchParams(window.location.search);
  const websiteEnquiry=params.get("service")==="websites";
  const plans={plus:"Plus",publishing:"Managed",charity:"Managed — Registered charity rate"};
  const key=params.get("plan");
  const enquiryName=Object.hasOwn(plans,key)?plans[key]:"Small Business Websites";
  const label=document.getElementById("website-service-label");
  label.hidden=!websiteEnquiry;
  label.querySelector("strong").textContent=enquiryName;
  started.value=Date.now();
  form.addEventListener('submit',async function(event){
    event.preventDefault();
    if(button.disabled)return;
    status.className='form-status';
    status.textContent='';
    if(!form.checkValidity()){form.reportValidity();return}
    button.disabled=true;button.textContent='Sending…';
    const payload=Object.fromEntries(new FormData(form).entries());
    if(websiteEnquiry)payload.message="Service: "+enquiryName+"\n\n"+payload.message;
    try{
      const response=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.message||'Your message could not be sent.');
      if(result.sent!==true && !payload.website)throw new Error('We could not confirm your enquiry. Please email or call us instead.');
      status.className='form-status success';status.textContent='Thanks—your message has been sent. We will be in touch soon.';
      form.reset();started.value=Date.now();
      if(result.sent===true && !payload.website)form.dispatchEvent(new Event('enquiry-sent'));
    }catch(error){
      status.className='form-status error';status.textContent=error.message||'Your message could not be sent. Please email or call us instead.';
    }finally{button.disabled=false;button.textContent='Send enquiry'}
  });
})();
