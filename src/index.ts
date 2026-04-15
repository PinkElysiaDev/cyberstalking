import { Context, Session } from 'koishi'
import { Config, name } from './config'
import type {
  BotRuleConfig,
  Config as CyberstalkingConfig,
  CyberstalkingRule,
  RegexFilterConfig,
  TemplateContext,
} from './types'
import { renderTemplate } from './template'
import { sendToDestinations } from './sender'
import {
  extractTextContent,
  getBotId,
  getTargetGroupName,
  getTargetUserName,
  parseBracketIds,
  previewMessage,
} from './utils'

export { Config, name } from './config'
export * from './types'

export const usage = `
## 插件功能说明

当指定平台下的指定 Bot 在指定群聊中监听到目标用户发言时，插件会将格式化后的提醒消息发送到配置好的群聊或私聊目标，并支持多目标串行发送与随机抖动延迟。

## 变量与标签说明

- \`{content}\`
- \`{time}\`
- \`{target_user}\`
- \`{target_user_id}\`
- \`{target_group}\`
- \`{target_group_id}\`
- \`{bot_id}\`
- \`{bot_platform}\`
- \`{bot_self_id}\`
- \`<at id="123456789"></at>\`
`

export function apply(ctx: Context, config: CyberstalkingConfig) {
  const logger = ctx.logger(name)

  const debugLog = (...args: unknown[]) => {
    if (config.debug) {
      logger.debug(args.join(' '))
    }
  }

  const verboseLog = (...args: unknown[]) => {
    if (config.verboseLogging) {
      logger.info(args.join(' '))
    }
  }

  const getMatchedBotConfig = (session: Session): BotRuleConfig | undefined => {
    const currentPlatform = session.platform ?? ''
    const currentSelfId = session.selfId ?? ''

    verboseLog(
      `[bot-scan] incoming platform=${currentPlatform}, selfId=${currentSelfId}, configuredBots=${config.bots.length}`,
    )

    for (const bot of config.bots) {
      const matched =
        bot.enabled &&
        bot.platform === currentPlatform &&
        bot.botId === currentSelfId

      verboseLog(
        `[bot-scan] candidate platform=${bot.platform}, botId=${bot.botId}, enabled=${bot.enabled}, platformMatched=${bot.platform === currentPlatform}, botIdMatched=${bot.botId === currentSelfId}, matched=${matched}`,
      )

      if (matched) return bot
    }

    return undefined
  }

  const matchRegexFilters = (
    ruleName: string,
    regexFilters: RegexFilterConfig[],
    content: string,
  ) => {
    const activeFilters = regexFilters.filter(
      (filter) => filter.enabled && filter.pattern.trim(),
    )

    if (!activeFilters.length) {
      verboseLog(
        `[regex-scan] ${ruleName}: skipped, no active regex filters, pass directly`,
      )
      return true
    }

    for (let index = 0; index < activeFilters.length; index++) {
      const filter = activeFilters[index]

      try {
        const regex = new RegExp(filter.pattern)
        const matched = regex.test(content)

        verboseLog(
          `[regex-scan] ${ruleName}: filter ${index + 1}/${activeFilters.length}, pattern=${JSON.stringify(filter.pattern)}, content=${JSON.stringify(content)}, matched=${matched}`,
        )

        if (matched) {
          verboseLog(
            `[regex-scan] ${ruleName}: passed by filter ${index + 1}`,
          )
          return true
        }
      } catch (error) {
        verboseLog(
          `[regex-scan] ${ruleName}: invalid regex at filter ${index + 1}, pattern=${JSON.stringify(filter.pattern)}, error=${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }

    verboseLog(`[regex-scan] ${ruleName}: all regex filters missed`)
    return false
  }

  const isRuleMatched = (session: Session, rule: CyberstalkingRule) => {
    const ruleName = rule.name || '(unnamed)'
    const content = extractTextContent(session)

    if (!rule.enabled) {
      verboseLog(`[rule-scan] ${ruleName}: skipped, rule disabled`)
      return false
    }

    if (!session.guildId || !session.userId) {
      verboseLog(
        `[rule-scan] ${ruleName}: skipped, guildId or userId missing`,
      )
      return false
    }

    if (!rule.template.trim()) {
      verboseLog(`[rule-scan] ${ruleName}: skipped, template is empty`)
      return false
    }

    if (!rule.destinations.length) {
      verboseLog(`[rule-scan] ${ruleName}: skipped, destinations is empty`)
      return false
    }

    const target = rule.targets.find((item) => {
      const parsedGroupIds = parseBracketIds(item.groupIds)
      const guildMatched = !!parsedGroupIds?.includes(session.guildId!)

      verboseLog(
        `[target-scan] ${ruleName}: rawGroupIds="${item.groupIds}", parsedGroupIds=${parsedGroupIds ? parsedGroupIds.join(',') : '(invalid or empty)'}, currentGuild=${session.guildId}, guildMatched=${guildMatched}`,
      )

      return guildMatched
    })

    if (!target) {
      verboseLog(
        `[rule-scan] ${ruleName}: skipped, no target matched guild=${session.guildId}`,
      )
      return false
    }

    const parsedUserIds = parseBracketIds(target.userIds)

    verboseLog(
      `[target-scan] ${ruleName}: matched target row, rawUserIds="${target.userIds}", parsedUserIds=${parsedUserIds ? parsedUserIds.join(',') : '(all users)'}, currentUser=${session.userId}`,
    )

    if (parsedUserIds && !parsedUserIds.includes(session.userId)) {
      verboseLog(
        `[rule-scan] ${ruleName}: skipped, current user is not in target user list`,
      )
      return false
    }

    if (!parsedUserIds) {
      verboseLog(
        `[rule-scan] ${ruleName}: target user list empty means all users in matched guilds`,
      )
    }

    const regexMatched = matchRegexFilters(
      ruleName,
      rule.regexFilters,
      content,
    )

    if (!regexMatched) {
      verboseLog(`[rule-scan] ${ruleName}: skipped, regex filters not matched`)
      return false
    }

    verboseLog(
      `[rule-scan] ${ruleName}: matched, destinations=${rule.destinations.length}`,
    )
    return true
  }

  const buildTemplateContext = async (
    session: Session,
  ): Promise<TemplateContext> => {
    const currentBotId = getBotId(session.platform, session.selfId)
    const content = extractTextContent(session)

    return {
      content,
      time: new Date(session.timestamp ?? Date.now()).toLocaleString(),
      target_user: await getTargetUserName(session),
      target_user_id: session.userId ?? session.event.user?.id ?? '',
      target_group: await getTargetGroupName(session),
      target_group_id: session.guildId ?? session.event.guild?.id ?? '',
      bot_id: currentBotId,
      bot_platform: session.platform ?? '',
      bot_self_id: session.selfId ?? '',
    }
  }

  logger.info(`plugin loaded, configured bots: ${config.bots.length}`)
  verboseLog(
    `anti-ban: baseDelay=${config.antiBan.baseDelaySeconds}s, jitter=${config.antiBan.jitterPercent}%`,
  )

  ctx.middleware(async (session, next) => {
    const incomingContent = extractTextContent(session)

    verboseLog(
      `[receive] platform=${session.platform ?? ''}, selfId=${session.selfId ?? ''}, guild=${session.guildId ?? ''}, user=${session.userId ?? ''}, channel=${session.channelId ?? ''}, content=${JSON.stringify(incomingContent)}, timestamp=${session.timestamp ?? ''}`,
    )

    if (!session.guildId || !session.userId) {
      verboseLog(
        '[receive] skipped, current message is not a valid guild user message',
      )
      return next()
    }

    const botConfig = getMatchedBotConfig(session)
    if (!botConfig) {
      debugLog(
        `[skip] no matched bot config for ${getBotId(session.platform, session.selfId)}`,
      )
      return next()
    }

    verboseLog(
      `[bot-match] matched platform=${botConfig.platform}, botId=${botConfig.botId}, rules=${botConfig.rules.length}`,
    )

    const matchedRules = botConfig.rules.filter((rule) =>
      isRuleMatched(session, rule),
    )

    if (!matchedRules.length) {
      verboseLog(
        `[skip] no matched rule for platform=${botConfig.platform}, botId=${botConfig.botId}, guild=${session.guildId}, user=${session.userId}`,
      )
      return next()
    }

    const templateContext = await buildTemplateContext(session)

    verboseLog(
      `[context] bot_id=${templateContext.bot_id}, target_user=${templateContext.target_user}, target_user_id=${templateContext.target_user_id}, target_group=${templateContext.target_group}, target_group_id=${templateContext.target_group_id}, content=${JSON.stringify(templateContext.content)}, time=${templateContext.time}`,
    )

    for (const rule of matchedRules) {
      try {
        verboseLog(
          `[match] platform=${botConfig.platform}, botId=${botConfig.botId}, rule=${rule.name || '(unnamed)'}, guild=${session.guildId}, user=${session.userId}, destinations=${rule.destinations.length}`,
        )
        verboseLog(
          `[template] rule=${rule.name || '(unnamed)'}, raw=${JSON.stringify(rule.template)}`,
        )

        const message = renderTemplate(rule.template, templateContext)

        verboseLog(
          `[template] rule=${rule.name || '(unnamed)'}, renderedSegments=${message.length}, preview=${JSON.stringify(previewMessage(message))}`,
        )

        await sendToDestinations(session, rule.destinations, message, {
          antiBan: config.antiBan,
          logger,
          debug: config.debug,
          verboseLogging: config.verboseLogging,
          ruleName: rule.name || '(unnamed)',
          messagePreview: previewMessage(message),
        })

        debugLog(
          `[done] rule=${rule.name || '(unnamed)'} processed for ${templateContext.target_user_id}`,
        )
      } catch (error) {
        logger.warn(
          `[rule] failed to process ${rule.name || '(unnamed)'}: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }

    return next()
  })
}
