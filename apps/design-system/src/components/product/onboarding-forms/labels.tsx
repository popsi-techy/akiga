export const TYPES_HREF = '/iga/configurations/identity-types';
/** The list, on the tab of the class a type belongs to. */
export const typesHref = (identityClass?: 'external' | 'internal') => `${TYPES_HREF}${identityClass === 'internal' ? '?tab=internal' : ''}`;
export const typeHref = (typeId: string, tab?: 'form') => `${TYPES_HREF}/${typeId}${tab ? `?tab=${tab}` : ''}`;
/** Choose what a new type's form starts from. */
export const chooseFormHref = (typeId: string) => `${TYPES_HREF}/${typeId}/choose-form`;
/** The builder, on the Draft or the Active version; `from` starts it with another version's fields. */
export const formEditHref = (typeId: string, from?: string) => `${TYPES_HREF}/${typeId}/form/edit${from ? `?from=${from}` : ''}`;
/** The builder right after choosing a form, where leaving asks whether to keep it. */
export const newFormHref = (typeId: string) => `${formEditHref(typeId)}?new=1`;

/**
 * What activating a version asks and says, the same everywhere it can be done. A type still being set
 * up becomes Active with its first version, so the dialog names both. Pass the type as it was before.
 */
export const formActivation = (type: { name: string; status: string }, version: number, live?: number) => {
  const both = type.status === 'draft';
  return {
    title: both ? `Activate ${type.name}?` : `Activate Version ${version}?`,
    body: both
      ? `This activates Version ${version} of its form and the identity type. Its requesters can onboard external users, and applications can give people this type.`
      : live
        ? `New ${type.name} requests use Version ${version} instead of Version ${live}. Submitted requests keep the version they were filled in with.`
        : `Requesters fill in this form to onboard someone as ${type.name}. You can edit it later as a new version.`,
    done: both ? `“${type.name}” and Version ${version} of its form are now active.` : `Version ${version} is now active.`,
  };
};
