import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from './drawer';

describe('Drawer', () => {
  let onOpenChange: ReturnType<typeof vi.fn<(open: boolean) => void>>;

  beforeEach(() => {
    onOpenChange = vi.fn<(open: boolean) => void>();
    render(
      <Drawer open onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerTitle>Archives</DrawerTitle>
          <DrawerDescription>Les cartes archivées</DrawerDescription>
          <button type="button">Restaurer</button>
        </DrawerContent>
      </Drawer>,
    );
  });

  it('is a dialog named by its title', () => {
    expect(screen.getByRole('dialog', { name: 'Archives' })).toBeTruthy();
  });

  it('closes with Escape', () => {
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('closes on a click outside it', async () => {
    // Radix listens for it after a setTimeout(0).
    await new Promise((resolve) => setTimeout(resolve, 0));
    const outside = document.querySelector('[data-slot="drawer-overlay"]')!;
    // Radix waits for the click that follows the press.
    fireEvent.pointerDown(outside, { button: 0 });
    fireEvent.click(outside);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
