import type { Logger, Session, h } from 'koishi'
import type { AntiBanConfig, DestinationConfig } from './types'
import { computeDelayMs, sleep } from './utils'

interface SenderOptions {
  antiBan: AntiBanConfig
  logger: Logger
  debug?: boolean
  verboseLogging?: boolean
  ruleName?: string
  messagePreview?: string
}

export async function sendToDestinations(
  session: Session,
  destinations: DestinationConfig[],
  message: h[],
  options: SenderOptions,
) {
  for (let index = 0; index < destinations.length; index++) {
    const destination = destinations[index]
    const currentIndex = index + 1
    const ruleName = options.ruleName || '(unnamed)'

    if (options.verboseLogging) {
      options.logger.info(
        `[sender] rule=${ruleName}, destination ${currentIndex}/${destinations.length}, type=${destination.type}, id=${destination.id}, preview=${JSON.stringify(options.messagePreview ?? '')}`,
      )
    }

    if (index > 0) {
      const delayMs = computeDelayMs(
        options.antiBan.baseDelaySeconds,
        options.antiBan.jitterPercent,
      )

      if (delayMs > 0) {
        if (options.verboseLogging) {
          options.logger.info(
            `[sender] rule=${ruleName}, waiting ${delayMs}ms before sending to ${destination.type}:${destination.id}, baseDelay=${options.antiBan.baseDelaySeconds}s, jitter=${options.antiBan.jitterPercent}%`,
          )
        }
        await sleep(delayMs)
      }
    }

    try {
      const sendPath = await sendSingleDestination(session, destination, message, options)
      if (options.debug || options.verboseLogging) {
        options.logger.info(
          `[sender] rule=${ruleName}, sent to ${destination.type}:${destination.id}, path=${sendPath}`,
        )
      }
    } catch (error) {
      options.logger.warn(
        `[sender] rule=${ruleName}, failed to send to ${destination.type}:${destination.id}: ${error instanceof Error ? error.stack || error.message : String(error)}`,
      )
    }
  }
}

async function sendSingleDestination(
  session: Session,
  destination: DestinationConfig,
  message: h[],
  options: SenderOptions,
) {
  const ruleName = options.ruleName || '(unnamed)'

  if (destination.type === 'guild') {
    if (options.verboseLogging) {
      options.logger.info(
        `[sender] rule=${ruleName}, path=guild-sendMessage, target=${destination.id}`,
      )
    }
    await session.bot.sendMessage(destination.id, message)
    return 'guild-sendMessage'
  }

  const bot = session.bot as any

  if (typeof bot.sendPrivateMessage === 'function') {
    if (options.verboseLogging) {
      options.logger.info(
        `[sender] rule=${ruleName}, path=sendPrivateMessage, target=${destination.id}`,
      )
    }
    await bot.sendPrivateMessage(destination.id, message)
    return 'sendPrivateMessage'
  }

  if (typeof bot.createDirectChannel === 'function') {
    if (options.verboseLogging) {
      options.logger.info(
        `[sender] rule=${ruleName}, path=createDirectChannel, target=${destination.id}`,
      )
    }
    const channel = await bot.createDirectChannel(destination.id)
    const channelId = typeof channel === 'string' ? channel : channel?.id
    if (!channelId) {
      throw new Error('failed to resolve direct channel id')
    }
    if (options.verboseLogging) {
      options.logger.info(
        `[sender] rule=${ruleName}, resolved direct channel=${channelId}, path=createDirectChannel->sendMessage`,
      )
    }
    await bot.sendMessage(channelId, message)
    return 'createDirectChannel->sendMessage'
  }

  if (typeof bot.getDmChannel === 'function') {
    if (options.verboseLogging) {
      options.logger.info(
        `[sender] rule=${ruleName}, path=getDmChannel, target=${destination.id}`,
      )
    }
    const channel = await bot.getDmChannel(destination.id)
    const channelId = typeof channel === 'string' ? channel : channel?.id
    if (!channelId) {
      throw new Error('failed to resolve dm channel id')
    }
    if (options.verboseLogging) {
      options.logger.info(
        `[sender] rule=${ruleName}, resolved dm channel=${channelId}, path=getDmChannel->sendMessage`,
      )
    }
    await bot.sendMessage(channelId, message)
    return 'getDmChannel->sendMessage'
  }

  throw new Error('private message is not supported by current adapter')
}
