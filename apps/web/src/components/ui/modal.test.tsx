import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, DialogContent, DialogTitle } from './dialog';
import { Drawer, DrawerContent, DrawerTitle } from './drawer';
import { Modal, ModalContent, ModalTitle } from './modal';

/** A toast's button, outside the dialog, as Sonner renders it. */
function Toast() {
  return (
    <ol data-sonner-toaster="">
      <li>
        <button type="button">Réessayer</button>
      </li>
    </ol>
  );
}

/** Radix listens after a setTimeout(0), then waits for the click. */
async function pressOutside(element: Element) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fireEvent.pointerDown(element, { button: 0 });
  fireEvent.click(element);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('dialogs and toasts', () => {
  it('keeps a modal open when a toast is clicked', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <Toast />
        <Modal open onOpenChange={onOpenChange}>
          <ModalContent aria-describedby={undefined}>
            <ModalTitle>Carte</ModalTitle>
          </ModalContent>
        </Modal>
      </>,
    );
    await pressOutside(screen.getByText('Réessayer'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('keeps a dialog open when a toast is clicked', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <Toast />
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Renommer</DialogTitle>
          </DialogContent>
        </Dialog>
      </>,
    );
    await pressOutside(screen.getByText('Réessayer'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('keeps a drawer open when a toast is clicked', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <Toast />
        <Drawer open onOpenChange={onOpenChange}>
          <DrawerContent aria-describedby={undefined}>
            <DrawerTitle>Archives</DrawerTitle>
          </DrawerContent>
        </Drawer>
      </>,
    );
    await pressOutside(screen.getByText('Réessayer'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('still closes a modal on a click outside anything else', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <button type="button">Ailleurs</button>
        <Modal open onOpenChange={onOpenChange}>
          <ModalContent aria-describedby={undefined}>
            <ModalTitle>Carte</ModalTitle>
          </ModalContent>
        </Modal>
      </>,
    );
    await pressOutside(screen.getByText('Ailleurs'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
