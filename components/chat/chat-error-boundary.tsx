"use client";

import * as React from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface Props {
  businessName: string;
  notifyEmail?: string | null;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
}

export class ChatErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4">
          <Alert>
            <AlertTitle>Chat unavailable</AlertTitle>
            <AlertDescription className="mt-2 space-y-2">
              <p>
                Something went wrong on our side. Try again, or contact{" "}
                {this.props.businessName}
                {this.props.notifyEmail ? ` at ${this.props.notifyEmail}` : ""}.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => this.setState({ hasError: false })}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      );
    }
    return this.props.children;
  }
}
