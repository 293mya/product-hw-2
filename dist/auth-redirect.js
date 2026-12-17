// Keep auth callbacks on the public Cloudflare Pages site, regardless of where a preview was opened.
const TRIPWISE_AUTH_REDIRECT='https://product-hw-2.pages.dev/';
if(typeof SB!=='undefined'&&SB?.auth){
  const signUp=SB.auth.signUp.bind(SB.auth),signInOtp=SB.auth.signInWithOtp.bind(SB.auth),reset=SB.auth.resetPasswordForEmail.bind(SB.auth);
  SB.auth.signUp=(args={})=>signUp({...args,options:{...(args.options||{}),emailRedirectTo:TRIPWISE_AUTH_REDIRECT}});
  SB.auth.signInWithOtp=(args={})=>signInOtp({...args,options:{...(args.options||{}),shouldCreateUser:false,emailRedirectTo:TRIPWISE_AUTH_REDIRECT}});
  SB.auth.resetPasswordForEmail=(email,options={})=>reset(email,{...options,redirectTo:TRIPWISE_AUTH_REDIRECT});
}
