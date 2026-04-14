import type { Session, h } from 'koishi'

const TARGET_USER_ID_REGEX = /<([^<>]+)>|<([^<>]+)>/g

export function getBotId(platform?: string, selfId?: string) {
  return `${platform ?? ''}:${selfId ?? ''}`
}

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

export function computeDelayMs(baseDelaySeconds: number, jitterPercent: number) {
  const baseMs = Math.max(0, baseDelaySeconds) * 1000
  if (baseMs === 0) return 0

  const jitter = Math.max(0, jitterPercent) / 100
  const minFactor = Math.max(0, 1 - jitter)
  const maxFactor = 1 + jitter
  const factor = minFactor + Math.random() * (maxFactor - minFactor)
  return Math.round(baseMs * factor)
}

export function parseTargetUserIds(input: string): string[] | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  const result: string[] = []
  for (const match of trimmed.matchAll(TARGET_USER_ID_REGEX)) {
    const id = (match[1] || match[2] || '').trim()
    if (id) result.push(id)
  }

  return result.length ? result : null
}

export function extractTextContent(session: Session) {
  return (
    session.stripped?.content ??
    session.content ??
    session.elements?.map((element) => element.toString(false)).join('') ??
    ''
  )
}

export function previewMessage(elements: h[]) {
  return elements
    .map((element) => {
      if (element.type === 'text') {
        return String(element.attrs?.content ?? '')
      }

      if (element.type === 'at') {
        return `@${String(element.attrs?.id ?? '')}`
      }

      return `<${element.type}>`
    })
    .join('')
}

export async function getTargetGroupName(session: Session) {
  const guildId = session.guildId ?? session.event.guild?.id
  if (!guildId) return ''

  try {
    return (
      (await session.bot.getGuild(guildId))?.name ??
      session.event.guild?.name ??
      guildId
    )
  } catch {
    return session.event.guild?.name ?? guildId
  }
}

export async function getTargetUserName(session: Session) {
  const userId = session.userId ?? session.event.user?.id ?? ''
  const fallback =
    session.username ||
    session.author?.nick ||
    session.author?.name ||
    session.event.member?.nick ||
    session.event.member?.name ||
    session.event.user?.nick ||
    session.event.user?.name ||
    userId

  if (!session.guildId || !userId) {
    return fallback
  }

  if (fallback && fallback !== userId) {
    return fallback
  }

  try {
    const member = await session.bot.getGuildMember(session.guildId, userId)
    return member.nick || member.user?.nick || member.user?.name || fallback
  } catch {
    return fallback
  }
}
