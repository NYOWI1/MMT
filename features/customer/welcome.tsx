'use client';
import { useActionState } from 'react';
import { ArrowRight } from 'lucide-react';
import { join } from './actions';
import Header from './table-header';

export function Welcome({ table, token }: { table: number; token: string }) {
  const [error, action, pending] = useActionState(join.bind(null, token), '');
  return (
    <main className='shell welcome'>
      <Header table={table} />
      <figure>
        <img
          src='/welcome.svg'
          alt='A bowl of wok-fried rice with chopsticks'
        />
        <figcaption>Myint Myat Thu Restaurant</figcaption>
      </figure>
      <h1>Join table {String(table).padStart(2, '0')}</h1>
      <p>Order together from your own phone.</p>
      <form action={action}>
        <label htmlFor='name'>Your name</label>
        <input
          id='name'
          name='name'
          required
          maxLength={48}
          autoComplete='given-name'
          placeholder='Enter your name'
        />
        {error && <p role='alert'>{error}</p>}
        <button className='primary' disabled={pending}>
          {pending ? 'Joining…' : 'Start ordering'} <ArrowRight size={17} />
        </button>
      </form>
    </main>
  );
}
