'use client';

import { SodViolationsList } from '@/components/product/sod/SodViolationsList';

/** The reviewer's SoD queue: violations assigned to the signed-in reviewer. */
export default function SodResolutionV3ListPage() {
  return (
    <SodViolationsList
      scope="mine"
      basePath="/iga/reviewer/sod-resolution-v3"
      description="Resolve SoD policy violations assigned to you or review resolutions you have already submitted."
    />
  );
}
