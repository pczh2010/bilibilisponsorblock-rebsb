import Config from "../src/config";
import { videoLabelCache } from "../src/requests/background/backgroundCache";
import { getVideoLabelBackground, getVideoLabelsBackground } from "../src/requests/background/videoLabelRequest";
import { callAPI } from "../src/requests/background-request-proxy";
import { BVID, Category, CategorySelection, CategorySkipOption } from "../src/types";

jest.mock("../src/config", () => ({
    __esModule: true,
    default: { config: { enableCache: true, categorySelections: [] } },
}));
jest.mock("../src/requests/background-request-proxy", () => ({ callAPI: jest.fn() }));
jest.mock("../src/requests/background/backgroundCache", () => ({
    videoLabelCache: {
        get: jest.fn(async () => undefined),
        set: jest.fn(async () => undefined),
        delete: jest.fn(async () => undefined),
        clear: jest.fn(async () => undefined),
    },
}));

const api = callAPI as jest.Mock;
const cache = videoLabelCache as jest.Mocked<typeof videoLabelCache>;

const reply = (body: unknown) => ({ status: 200, ok: true, responseText: JSON.stringify(body) });
const label = (videoID: string, ...categories: string[]) => ({
    videoID,
    segments: categories.map((category) => ({
        cid: "1",
        category,
        UUID: "u",
        locked: 0,
        votes: 1,
        videoDuration: 100,
    })),
});
const bv = (id: string) => id as BVID;
const bvids = (count: number): BVID[] =>
    Array.from({ length: count }, (_, i) => bv(`BV${String(i).padStart(3, "0")}`));

beforeEach(() => {
    api.mockReset().mockResolvedValue(reply([]));
    (cache.get as jest.Mock).mockReset().mockResolvedValue(undefined);
    (cache.set as jest.Mock).mockReset().mockResolvedValue(undefined);
    Config.config.categorySelections = [
        { name: "sponsor" as Category, option: CategorySkipOption.AutoSkip },
        { name: "aigc" as Category, option: CategorySkipOption.Disabled },
    ] as CategorySelection[];
});

test("posts one batch request, dedupes bvids, aggregates categories and caches every result", async () => {
    api.mockResolvedValueOnce(reply([
        label("BV1", "aigc_video"),
        label("BV1", "sponsor"),
        label("BV2", "aigc_video"),
        label("BV3", "sponsor"),
    ]));

    const result = await getVideoLabelsBackground([bv("BV1"), bv("BV1"), bv("BV2"), bv("BV3"), bv("BV4")], false);

    expect(api).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0].slice(0, 3)).toEqual([
        "POST",
        "/api/videoLabels/batch",
        { videoIDs: ["BV1", "BV2", "BV3", "BV4"] },
    ]);
    expect(result).toEqual({ BV1: "sponsor", BV2: null, BV3: "sponsor", BV4: null });
    expect(cache.set).toHaveBeenCalledTimes(4);
    expect(cache.set).toHaveBeenCalledWith("BV2", "aigc_video");
});

test("cached videos are skipped and disabled categories are filtered before returning", async () => {
    (cache.get as jest.Mock).mockImplementation(async (bvId: string) =>
        bvId === "BV1" ? "sponsor" : bvId === "BV2" ? "aigc_video" : undefined
    );

    const result = await getVideoLabelsBackground([bv("BV1"), bv("BV2"), bv("BV3")], false);

    expect(result).toEqual({ BV1: "sponsor", BV2: null, BV3: null });
    expect(api).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0][2]).toEqual({ videoIDs: ["BV3"] });
});

test("refreshCache bypasses cache and refreshes stored entries", async () => {
    (cache.get as jest.Mock).mockResolvedValue("sponsor");
    api.mockResolvedValueOnce(reply([label("BV1", "sponsor")]));

    const result = await getVideoLabelsBackground([bv("BV1")], true);

    expect(cache.get).not.toHaveBeenCalled();
    expect(api).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ BV1: "sponsor" });
    expect(cache.set).toHaveBeenCalledWith("BV1", "sponsor");
});

test("splits more than 100 bvids into multiple batch requests", async () => {
    const ids = bvids(205);
    api.mockResolvedValue(reply([]));

    const result = await getVideoLabelsBackground(ids, false);

    expect(api).toHaveBeenCalledTimes(3);
    expect(api.mock.calls.map((call) => call[2].videoIDs.length)).toEqual([100, 100, 5]);
    expect(Object.keys(result)).toHaveLength(205);
});

test("failed batch does not poison cache and returns null categories", async () => {
    api.mockResolvedValueOnce({ status: 500, ok: false, responseText: "" });

    const result = await getVideoLabelsBackground([bv("BV1")], false);

    expect(result).toEqual({ BV1: null });
    expect(cache.set).not.toHaveBeenCalled();
});

test("malformed JSON is treated as a failed batch", async () => {
    api.mockResolvedValueOnce({ status: 200, ok: true, responseText: "not json" });

    const result = await getVideoLabelsBackground([bv("BV1")], false);

    expect(result).toEqual({ BV1: null });
    expect(cache.set).not.toHaveBeenCalled();
});

test("single-video wrapper parses bvid and reuses the batch path", async () => {
    api.mockResolvedValueOnce(reply([label("BV2", "sponsor")]));

    await expect(getVideoLabelBackground("BV2+123" as never, false)).resolves.toBe("sponsor");
    expect(api.mock.calls[0][2]).toEqual({ videoIDs: ["BV2"] });
});
