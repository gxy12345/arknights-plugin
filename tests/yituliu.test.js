import test from 'node:test'
import assert from 'node:assert/strict'
import { getOperatorStatistics, getRecommendedStages } from '../model/yituliu.js'

const reply = (data, extra = {}) => async () => ({ ok: true, status: 200, json: async () => ({ code: 200, msg: '操作成功', data }), ...extra })
const stage = (stageCode, itemId, itemName, stageEfficiency, sampleSize = 1000) => ({ stageCode, itemId, itemName, stageEfficiency, sampleSize, knockRating: 0.5, spm: 5, zoneName: '无关字段' })

test('刷图推荐按效率取前三，系列名不受主产物影响，无法识别的系列跳过', async () => {
    let called
    const list = await getRecommendedStages({
        fetcher: async (url, options) => {
            called = { url, options }
            return reply({
                recommendedStage: [
                    { itemSeriesId: '30013', stageResultList: [stage('10-6', '30013', '固源岩组', 0.91), stage('S3-2', '30013', '固源岩组', 0.8), stage('1-7', '30012', '固源岩', 1), stage('12-15', '30013', '固源岩组', 0.91, 9000)] },
                    { itemSeriesId: '39999', stageResultList: [stage('X-1', '30012', '固源岩', 1)] }
                ]
            })()
        }
    })
    assert.equal(called.url, 'https://backend.yituliu.cn/stage/v7/recommended')
    assert.equal(called.options.method, 'POST')
    assert.deepEqual(JSON.parse(called.options.body), { expCoefficient: 0.633, sampleSize: 300 })
    assert.equal(list.length, 1)
    assert.equal(list[0].itemType, '固源岩组')
    assert.deepEqual(list[0].stageResultList.map(item => item.stageCode), ['1-7', '12-15', '10-6'])
    assert.deepEqual(Object.keys(list[0].stageResultList[0]), ['stageCode', 'knockRating', 'spm', 'stageEfficiency'])
})

test('养成统计直接返回干员数组', async () => {
    const data = [{ charId: 'char_002_amiya', own: 1, sampleSize: 1 }]
    assert.deepEqual(await getOperatorStatistics({ fetcher: reply(data) }), data)
})

test('接口失败或格式变化时抛出错误，由命令统一提示', async () => {
    const notFound = async () => ({ ok: false, status: 404 })
    const badCode = async () => ({ ok: true, json: async () => ({ code: 500, msg: '异常' }) })
    for (const request of [getRecommendedStages, getOperatorStatistics]) {
        await assert.rejects(request({ fetcher: notFound }), /HTTP 404/)
        await assert.rejects(request({ fetcher: badCode }), /异常/)
        await assert.rejects(request({ fetcher: reply({ result: [] }) }), /一图流接口错误/)
    }
})
