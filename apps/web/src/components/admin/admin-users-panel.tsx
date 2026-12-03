// Copyright (c) 2026 EdTech. All rights reserved.

"use client";

import { useActionState, useId } from "react";
import { Trash2 } from "lucide-react";

import {
  addAdmin,
  removeAdmin,
  type AddAdminState,
  type RemoveAdminState,
} from "@/app/admin/admins-actions";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogCornerClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Add and remove admins (PRD FR-10). A new admin is emailed a link to choose
// their own password. You cannot remove yourself or the last admin.

export interface AdminRow {
  id: string;
  email: string;
  createdAt: string;
}

export function AdminUsersPanel({
  admins,
  currentId,
  addAction = addAdmin,
  removeAction = removeAdmin,
}: {
  admins: AdminRow[];
  currentId: string;
  addAction?: (state: AddAdminState, formData: FormData) => Promise<AddAdminState>;
  removeAction?: (state: RemoveAdminState, formData: FormData) => Promise<RemoveAdminState>;
}) {
  const [addState, addFormAction, adding] = useActionState(addAction, null);
  const [removeState, removeFormAction, removing] = useActionState(removeAction, null);
  const id = useId();
  const addError = addState && "error" in addState ? addState.error : null;
  const added = addState && "added" in addState ? addState.added : null;

  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col">
        {admins.map((admin) => {
          const self = admin.id === currentId;
          return (
            <li
              key={admin.id}
              className="flex items-center gap-3 border-b border-border/60 py-2.5 last:border-0"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {admin.email}
              </span>
              {self && <Badge variant="secondary">You</Badge>}
              <span className="hidden text-xs text-muted-foreground sm:inline">
                Added {new Date(admin.createdAt).toLocaleDateString("en-PH")}
              </span>
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      className="shrink-0 rounded-full"
                      disabled={self || admins.length <= 1}
                      aria-label={
                        self ? "You cannot remove yourself" : `Remove ${admin.email}`
                      }
                    />
                  }
                >
                  <Trash2 aria-hidden />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogCornerClose />
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove this admin?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {admin.email} will be signed out and can no longer open this
                      page.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <form action={removeFormAction}>
                    <input type="hidden" name="id" value={admin.id} />
                    <AlertDialogFooter>
                      <AlertDialogClose render={<Button type="button" variant="outline" />}>
                        Keep admin
                      </AlertDialogClose>
                      <AlertDialogClose
                        render={<Button type="submit" variant="destructive" />}
                        disabled={removing}
                      >
                        Remove
                      </AlertDialogClose>
                    </AlertDialogFooter>
                  </form>
                </AlertDialogContent>
              </AlertDialog>
            </li>
          );
        })}
      </ul>
      {removeState?.error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {removeState.error}
        </p>
      )}

      <form action={addFormAction} className="flex max-w-md flex-col gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-foreground">
          Add an admin
        </label>
        <div className="flex gap-2">
          <Input
            id={id}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            placeholder="name@example.com"
            disabled={adding}
            aria-invalid={addError ? true : undefined}
            className="h-11 min-w-0 flex-1 rounded-xl text-base"
          />
          <Button
            type="submit"
            size="lg"
            disabled={adding}
            className="h-11 shrink-0 rounded-full px-5 font-bold hover:bg-primary/85"
          >
            {adding ? "Adding…" : "Add"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          They get an email with a link to choose their own password.
        </p>
        {addError && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {addError}
          </p>
        )}
        {added && (
          <p role="status" className="text-sm font-semibold text-foreground">
            Link sent to {added}.
          </p>
        )}
      </form>
    </div>
  );
}
