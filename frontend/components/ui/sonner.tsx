"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="top-right"
      richColors={false}
      offset={16}
      gap={12}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-success" />,
        info: <InfoIcon className="size-4 text-primary" />,
        warning: <TriangleAlertIcon className="size-4 text-ink-muted" />,
        error: <OctagonXIcon className="size-4 text-destructive" />,
        loading: <Loader2Icon className="size-4 animate-spin text-muted-foreground" />,
      }}
      style={
        {
          "--normal-bg": "var(--canvas)",
          "--normal-text": "var(--ink)",
          "--normal-border": "var(--hairline)",
          "--normal-bg-hover": "var(--surface-soft)",
          "--normal-border-hover": "var(--hairline)",
          "--border-radius": "var(--radius-lg)",
          "--success-bg": "var(--canvas)",
          "--success-border": "var(--hairline)",
          "--success-text": "var(--ink)",
          "--info-bg": "var(--canvas)",
          "--info-border": "var(--hairline)",
          "--info-text": "var(--ink)",
          "--warning-bg": "var(--canvas)",
          "--warning-border": "var(--hairline)",
          "--warning-text": "var(--ink)",
          "--error-bg": "var(--canvas)",
          "--error-border": "var(--hairline)",
          "--error-text": "var(--ink)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          title: "cn-toast-title",
          description: "cn-toast-description",
          actionButton: "cn-toast-action",
          cancelButton: "cn-toast-cancel",
          closeButton: "cn-toast-close",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
