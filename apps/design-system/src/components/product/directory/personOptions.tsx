import * as React from 'react';
import { Avatar, type SelectOption } from '@ds/components';

/**
 * People as Select options: a round avatar, the name, and the email under it. The same rows
 * everywhere a person is picked from a dropdown (Manager on add, edit and bulk assign).
 */
export function personOptions(people: { id: string; name: string; email?: string }[]): SelectOption[] {
  return [...people]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({
      value: p.id,
      label: p.name,
      description: p.email,
      icon: <Avatar name={p.name} size="sm" kind="person" />,
    }));
}
