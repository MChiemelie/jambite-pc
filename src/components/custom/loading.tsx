export default function Loading() {
  return (
    <div className='auth-splash'>
      <img src='/images/icons/logo.png' alt='' aria-hidden='true' />
      <span className='auth-splash-name'>Jambite</span>
      <span className='auth-splash-tagline'>Ace JAMB CBT with AI</span>
      <span className='auth-spinner' role='status' aria-label='Loading' />
    </div>
  );
}