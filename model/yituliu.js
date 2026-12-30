const STAGE_API = 'https://backend.yituliu.cn/stage/v7/recommended'
const OPERATOR_STAT_API = 'https://auth.yituliu.cn/open/ak-operator-statistics/result'

async function request(url, options, fetcher) {
    const response = await fetcher(url, { ...options, signal: AbortSignal.timeout(25000) })
    if (!response.ok) throw new Error(`一图流接口错误: HTTP ${response.status}`)
    const res = await response.json()
    if (res?.code !== 200 || !res.data) throw new Error(`一图流接口错误: ${res?.msg || '返回数据异常'}`)
    return res.data
}

/** 各材料系列综合效率最高的几个关卡 */
export async function getRecommendedStages({ fetcher = fetch, limit = 3 } = {}) {
    const data = await request(STAGE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expCoefficient: 0.633, sampleSize: 300 })
    }, fetcher)
    if (!Array.isArray(data.recommendedStage)) throw new Error('一图流接口错误: 缺少推荐关卡')

    return data.recommendedStage.flatMap(({ itemSeriesId, stageResultList }) => {
        // 接口只给系列 ID，系列名取自主产物就是该材料的关卡（如 1-7 主产物是固源岩，但属于固源岩组）
        const itemType = stageResultList?.find(stage => stage.itemId === itemSeriesId)?.itemName
        if (!itemType) return []
        const stages = [...stageResultList]
            .sort((a, b) => b.stageEfficiency - a.stageEfficiency || b.sampleSize - a.sampleSize)
            .slice(0, limit)
            .map(({ stageCode, knockRating, spm, stageEfficiency }) => ({ stageCode, knockRating, spm, stageEfficiency }))
        return [{ itemId: itemSeriesId, itemType, stageResultList: stages }]
    })
}

/** 全部干员的养成统计，数组元素含 charId / own / sampleSize / elite / skill1-3 / mod* */
export async function getOperatorStatistics({ fetcher = fetch } = {}) {
    const data = await request(OPERATOR_STAT_API, {}, fetcher)
    if (!Array.isArray(data)) throw new Error('一图流接口错误: 养成统计格式异常')
    return data
}
