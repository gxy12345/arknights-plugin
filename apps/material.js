import { rulePrefix } from '../utils/common.js'
import setting from '../utils/setting.js';
import runtimeRender from '../utils/runtimeRender.js'
import { getRecommendedStages } from '../model/yituliu.js'
import fs from 'node:fs'

const cache_key = 'ARKNIGHTS:WEB_DATA:MATERIAL'
const icon_dir = new URL('../resources/gameData/material/', import.meta.url)

export class Material extends plugin {
    constructor() {
        super({
            name: '[arknights-plugin]刷图材料查询',
            dsc: '刷图推荐',
            event: 'message',
            priority: 1000,
            rule: [
                {
                    reg: `^${rulePrefix}(刷图推荐|刷图掉落|刷图材料|材料掉落|材料掉率|素材掉落|素材掉率)$`,
                    fnc: 'materialRcmd'
                },
            ]
        })
        this.bindUser = {}
        this.setting = setting.getConfig('game_info')
    }

    async materialRcmd() {
        let ytl_data = await this.getYTLData()
        if (!ytl_data) {
            await this.reply('获取掉落信息失败，请稍后再试')
            return true
        }

        let rcmd_result_list = ytl_data.recommendedStageList.map(item => ({
            ...item,
            // 本地没有图标的新材料使用官方图标
            iconUrl: fs.existsSync(new URL(`${encodeURIComponent(item.itemType)}.png`, icon_dir))
                ? '' : `https://web.hycdn.cn/arknights/game/assets/item/${item.itemId}.png`
        }))

        await runtimeRender(this.e, 'material/material.html', {
            rcmd_result_list: rcmd_result_list,
            updateTime: ytl_data.updateTime
        }, {
            scale: 1.6
        })
        return true


    }

    async getYTLData() {
        let cacheData = await redis.get(cache_key)
        if (cacheData) {
            return JSON.parse(cacheData)
        }
        let result
        try {
            result = {
                recommendedStageList: await getRecommendedStages(),
                updateTime: new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
            }
        } catch (error) {
            logger.error('[arknights-plugin] 获取一图流掉率失败:', error)
            return null
        }
        await redis.set(cache_key, JSON.stringify(result), { EX: 900 });
        return result
    }
}
