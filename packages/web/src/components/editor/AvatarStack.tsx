'use client'

interface CollabUser {
  clientId: number
  name: string
  color: string
}

interface Props {
  users: CollabUser[]
}

export function AvatarStack({ users }: Props) {
  if (users.length === 0) return null

  const visible = users.slice(0, 5)
  const overflow = users.length - visible.length

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((u) => (
        <div
          key={u.clientId}
          title={u.name}
          className="h-7 w-7 rounded-full border-2 border-background flex items-center justify-center text-[10px] font-semibold text-white flex-shrink-0"
          style={{ backgroundColor: u.color }}
        >
          {u.name.charAt(0).toUpperCase()}
        </div>
      ))}
      {overflow > 0 && (
        <div className="h-7 w-7 rounded-full border-2 border-background bg-muted flex items-center justify-center text-[10px] font-medium text-muted-foreground">
          +{overflow}
        </div>
      )}
    </div>
  )
}
