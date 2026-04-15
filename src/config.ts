import { Schema } from 'koishi'
import type {
  AntiBanConfig,
  BotRuleConfig,
  Config as CyberstalkingConfig,
  CyberstalkingRule,
  DestinationConfig,
  RegexFilterConfig,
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
    groupIds: Schema.string().default(''),
    userIds: Schema.string().default(''),
  })
}

const createRegexFilterSchema = (): Schema<RegexFilterConfig> => {
  return Schema.object({
    enabled: Schema.boolean()
      .default(true)
      .description('启用'),
    pattern: Schema.string()
      .default('')
      .description('正则表达式'),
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
      .description(
        '监听目标列表。目标群使用 <123><456> 格式配置多个群；目标用户使用 <123><456> 格式配置多个用户；目标用户留空表示这些群中的所有用户。',
      ),
    regexFilters: Schema.array(createRegexFilterSchema())
      .role('table')
      .default([])
      .description(
        '正则过滤规则列表。按顺序匹配，命中任意一条已启用规则即通过；留空表示不启用正则过滤。具体过滤写法请参考 README。',
      ),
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
