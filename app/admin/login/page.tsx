'use client';
import { useActionState } from 'react';
import { signIn } from '@/features/staff/actions';
import '../staff.css';

export default function Login() {
  const [error, submit, pending] = useActionState(signIn, '');
  return (
    <main className='staff-login'>
      <aside>
        <strong>MMT</strong>
        <h2>
          Myint Myat Thu
          <br />
          Restaurant
        </h2>
        <p>Staff workspace</p>
      </aside>
      <form action={submit}>
        <h1>Staff sign-in</h1>
        <label>
          Staff email
          <input name='email' type='email' autoComplete='username' required />
        </label>
        <label>
          Password
          <input
            name='password'
            type='password'
            autoComplete='current-password'
            required
          />
        </label>
        {error && <p role='alert'>{error}</p>}
        <button className='primary' disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
