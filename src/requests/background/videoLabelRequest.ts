import Config from "../../config";
import { isCategoryEnabled } from "../../config/categoryConfig";
import { getCategoryRecordKey, pickPreferredFullVideoCategory } from "../../config/categoryGroups";
import { VIDEO_LABEL_BATCH_ENDPOINT_PATH } from "../../config/serverConfig";
import { BVID, Category, NewVideoID } from "../../types";
import { parseBvidAndCidFromVideoId } from "../../utils/videoIdUtils";
import { callAPI } from "../background-request-proxy";
import { LabelBlock, VideoLabelBatchResponse } from "../type/requestType";
import { videoLabelCache } from "./backgroundCache";

const VIDEO_LABEL_BATCH_LIMIT = 100;

function isEnabledLabel(category: Category | null): boolean {
    if (!category) return false;
    const selection = Config?.config?.categorySelections?.find(
        (entry) => entry.name === getCategoryRecordKey(category)
    );
    return isCategoryEnabled(selection);
}

/**
 * 通过 POST /api/videoLabels/batch 拉取一批视频的整片标签。
 * 返回 null 表示请求失败，避免用空结果污染缓存。
 */
async function fetchVideoLabelsBatch(bvIds: BVID[], skipServerCache: boolean): Promise<LabelBlock | null> {
    const response = await callAPI(
        "POST",
        VIDEO_LABEL_BATCH_ENDPOINT_PATH,
        { videoIDs: bvIds },
        skipServerCache
    );
    if (!response.ok || response.status !== 200) return null;

    let data: VideoLabelBatchResponse;
    try {
        data = JSON.parse(response.responseText) as VideoLabelBatchResponse;
    } catch {
        return null;
    }
    if (!Array.isArray(data)) return null;

    const categoriesByVideo = new Map<BVID, string[]>();
    for (const video of data) {
        if (!video?.videoID) continue;
        const categories = categoriesByVideo.get(video.videoID) ?? [];
        for (const segment of video.segments ?? []) {
            if (typeof segment?.category === "string" && segment.category) categories.push(segment.category);
        }
        categoriesByVideo.set(video.videoID, categories);
    }

    const block: LabelBlock = {};
    for (const [videoID, categories] of categoriesByVideo) {
        const preferred = pickPreferredFullVideoCategory(categories);
        block[videoID] = preferred ? (preferred as Category) : null;
    }
    return block;
}

/**
 * 批量查询整片标签：命中本地缓存的视频不再请求，未命中的按 100 个一组走 batch 接口。
 */
export async function getVideoLabelsBackground(bvIds: BVID[], refreshCache: boolean): Promise<LabelBlock> {
    const uniqueBvIds: BVID[] = [];
    const seen = new Set<string>();
    for (const bvId of bvIds) {
        if (bvId && !seen.has(bvId)) {
            seen.add(bvId);
            uniqueBvIds.push(bvId);
        }
    }
    if (uniqueBvIds.length === 0) return {} as LabelBlock;

    const result: LabelBlock = {};
    const toFetch: BVID[] = [];
    for (const bvId of uniqueBvIds) {
        const cached = refreshCache ? undefined : await videoLabelCache.get(bvId, true);
        if (cached !== undefined) {
            result[bvId] = isEnabledLabel(cached) ? cached : null;
            continue;
        }
        toFetch.push(bvId);
    }

    for (let start = 0; start < toFetch.length; start += VIDEO_LABEL_BATCH_LIMIT) {
        const chunk = toFetch.slice(start, start + VIDEO_LABEL_BATCH_LIMIT);
        const fetched = await fetchVideoLabelsBatch(chunk, refreshCache);
        for (const bvId of chunk) {
            const category = fetched?.[bvId] ?? null;
            result[bvId] = isEnabledLabel(category) ? category : null;
            if (fetched) await videoLabelCache.set(bvId, category);
        }
    }

    return result;
}

/** 单视频查询入口，复用批量实现。 */
export async function getVideoLabelBackground(videoID: NewVideoID, refreshCache: boolean): Promise<Category | null> {
    const { bvId } = parseBvidAndCidFromVideoId(videoID);
    if (!bvId) return null;

    const block = await getVideoLabelsBackground([bvId], refreshCache);
    return block[bvId] ?? null;
}
