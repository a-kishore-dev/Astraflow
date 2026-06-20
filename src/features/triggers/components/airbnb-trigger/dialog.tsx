"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AirbnbTriggerDialog = ({ open, onOpenChange }: Props) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Airbnb Trigger</DialogTitle>
          <DialogDescription>
            This trigger listens for new Airbnb bookings. Configure your Airbnb
            API credentials in the environment variables.
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
};
