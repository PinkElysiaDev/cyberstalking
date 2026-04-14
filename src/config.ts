import { Schema } from 'koishi'
import type {
  AntiBanConfig,
  BotRuleConfig,
  Config as CyberstalkingConfig,
  CyberstalkingRule,
  DestinationConfig,
  TargetPairConfig,
} from './types'

const DEFAULT_TEMPLATE = `监控到 {target_user}({target_user_id}) 在 {target_group} 发言：
{content}

时间：{time}
<at id="123456789"></at>`

const createDestinationSchema = (): Schema<DestinationConfig> => {
  return Schema.object({
    type: Schema.union([
      Schema.const('guild' as const).description('群聊'),
      Schema.const('private' as const).description('私聊'),
    ]).description('发送目标类型'),
    id: Schema.string().description('目标 ID'),
  })
}

const createTargetSchema = (): Schema<TargetPairConfig> => {
  return Schema.object({
    groupId: Schema.string().description('群聊 ID'),
    userIds: Schema.string()
      .default('')
      .description('目标用户，格式如 <123><456>，留空表示该群所有用户'),
  })
}

const createRuleSchema = (): Schema<CyberstalkingRule> => {
  return Schema.object({
    enabled: Schema.boolean()
      .default(true)
      .description('是否启用此规则'),
    name: Schema.string()
      .default('')
      .description('规则名称'),
    targets: Schema.array(createTargetSchema())
      .role('table')
      .default([])
      .description('监听目标列表'),
    destinations: Schema.array(createDestinationSchema())
      .role('table')
      .default([])
      .description('提醒发送目标列表'),
    template: Schema.string()
      .role('textarea')
      .default(DEFAULT_TEMPLATE)
      .description('提醒消息模板'),
  })
}

const createBotConfigSchema = (): Schema<BotRuleConfig> => {
  return Schema.object({
    platform: Schema.string()
      .required()
      .description('Bot 平台名称，例如 onebot'),
    botId: Schema.string()
      .required()
      .description('Bot 账号 ID'),
    enabled: Schema.boolean()
      .default(true)
      .description('是否启用此 Bot 配置'),
    rules: Schema.array(createRuleSchema())
      .role('list')
      .default([])
      .description('该 Bot 的监控规则列表'),
  })
}

const antiBanSchema: Schema<AntiBanConfig> = Schema.object({
  baseDelaySeconds: Schema.number()
    .min(0)
    .max(300)
    .step(0.1)
    .default(4)
    .description('多目标发送时的基础间隔秒数，0 表示不额外延迟'),
  jitterPercent: Schema.number()
    .min(0)
    .max(100)
    .step(1)
    .default(50)
    .description('发送间隔随机抖动百分比，例如 50 表示 ±50%'),
})

export const ConfigSchema: Schema<CyberstalkingConfig> = Schema.intersect([
  Schema.object({
    antiBan: antiBanSchema,
    debug: Schema.boolean()
      .default(false)
      .description('启用调试日志'),
    verboseLogging: Schema.boolean()
      .default(false)
      .description('启用详细日志'),
  }).description('发送与日志设置'),
  Schema.object({
    bots: Schema.array(createBotConfigSchema())
      .role('list')
      .default([])
      .description('Bot 行为配置'),
  }).description('Bot 行为配置'),
])

export const name = 'cyberstalking'
export const Config = ConfigSchema
