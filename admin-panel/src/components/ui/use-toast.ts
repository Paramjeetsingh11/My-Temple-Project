"use client"

import * as React from "react"

export function useToast() {
  const toast = ({ title, description, variant }: { title?: string, description?: string, variant?: string }) => {
    console.log(`[TOAST] ${variant === 'destructive' ? 'ERROR' : 'SUCCESS'}: ${title} - ${description}`);
    // Fallback to alert for simplicity in this run if UI is not fully set up
    if (typeof window !== 'undefined') {
      // window.alert(`${title}\n${description}`);
    }
  };

  return {
    toast,
    toasts: [],
    dismiss: () => {}
  }
}
