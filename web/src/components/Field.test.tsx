import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PasswordField } from './Field';

describe('PasswordField', () => {
  it('toggles password visibility with a labelled, pressed-state button', async () => {
    render(<PasswordField label="Mật khẩu" name="password" />);
    const input = screen.getByLabelText('Mật khẩu', { selector: 'input' });
    const toggle = screen.getByRole('button', { name: 'Hiện mật khẩu' });
    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });
});
