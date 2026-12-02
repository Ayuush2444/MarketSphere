// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,test,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {Fields,State,money} from '../app/shared';

afterEach(cleanup);
test('formats integer cents',()=>expect(money(12900)).toBe('$129.00'));
test('provides an accessible service error',()=>{
  render(<State error={new Error('Service unavailable')}/>);
  expect(screen.getByRole('alert').textContent).toContain('Service unavailable');
});
test('submits labeled fields and resets only after success',async()=>{
  const submit=vi.fn().mockResolvedValue(true);
  render(<Fields label="Save profile" fields={[{key:'name',label:'Display name'}]} onSubmit={submit}/>);
  const input=screen.getByRole('textbox',{name:'Display name'}) as HTMLInputElement;
  fireEvent.change(input,{target:{value:'Market Customer'}});
  fireEvent.click(screen.getByRole('button',{name:'Save profile'}));
  await waitFor(()=>expect(input.value).toBe(''));
  expect(submit).toHaveBeenCalledWith({name:'Market Customer'});
});
