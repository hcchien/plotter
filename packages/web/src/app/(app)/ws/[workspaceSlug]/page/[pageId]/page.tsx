import { PageEditorClient } from './PageEditorClient'

interface Props {
  params: { workspaceSlug: string; pageId: string }
}

export default function PageRoute({ params }: Props) {
  return (
    <main className="flex-1 overflow-y-auto min-h-0">
      <PageEditorClient workspaceSlug={params.workspaceSlug} pageId={params.pageId} />
    </main>
  )
}
