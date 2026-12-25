import { BVID, Category, NewVideoID } from "../types";
import { LabelBlock } from "./type/requestType";

/**
 * Content-side thin wrapper: forward to background to leverage persistent caching.
 */
export async function getVideoLabel(videoID: NewVideoID, refreshCache = false): Promise<Category | null> {
    return await new Promise<Category | null>((resolve) => {
        chrome.runtime.sendMessage(
            { message: "getVideoLabel", videoID, refreshCache },
            (response: { category?: Category | null }) => resolve(response?.category ?? null)
        );
    });
}

/**
 * 批量查询整片标签：一次消息最多携带服务端允许的 100 个 bvid，
 * 由后台合并为一次 POST /api/videoLabels/batch 请求。
 */
export async function getVideoLabels(videoIDs: BVID[], refreshCache = false): Promise<LabelBlock> {
    return await new Promise<LabelBlock>((resolve) => {
        chrome.runtime.sendMessage(
            { message: "getVideoLabels", videoIDs, refreshCache },
            (response: { labels?: LabelBlock }) => resolve(response?.labels ?? {})
        );
    });
}

/**
 * Optional: force clear cache for a specific videoID or all.
 * - When videoID is provided, only that video's entry is removed
 * - When omitted, clears the entire cache
 */
export async function clearVideoLabelCache(videoID?: string): Promise<boolean> {
    return await new Promise<boolean>((resolve) => {
        chrome.runtime.sendMessage({ message: "clearVideoLabelCache", videoID }, (response: { ok: boolean }) =>
            resolve(Boolean(response?.ok))
        );
    });
}
