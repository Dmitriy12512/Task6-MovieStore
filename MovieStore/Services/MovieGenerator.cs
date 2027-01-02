using System.IO.Hashing;
using System.Text;
using System.Text.Json;
using Bogus;

namespace MovieStore.Services;

public record RegionData(
    string Region,
    string RegionName,
    string BogusLocale,
    string[] Genres,
    string[] TitleTemplates,
    string[] Adjectives,
    string[] Nouns,
    string[] Places,
    string[] ReviewTemplates);

public record ReviewDto(string Author, string Text);

public record MovieDto(
    long Index,
    string Title,
    string[] Actors,
    int Year,
    string Genre,
    int Likes,
    ReviewDto[] Reviews);

public class MovieGenerator
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };
    private readonly Dictionary<string, RegionData> _localization;

    public MovieGenerator(IWebHostEnvironment env)
    {
        var dir = Path.Combine(env.ContentRootPath, "Data", "Locales");
        _localization = Directory.GetFiles(dir, "*.json")
            .Select(f => JsonSerializer.Deserialize<RegionData>(File.ReadAllText(f), JsonOpts)!)
            .ToDictionary(l => l.Region, StringComparer.OrdinalIgnoreCase);
    }

    public IEnumerable<object> GetLocalizations() =>
        _localization.Values.Select(l => new { l.Region, l.RegionName });

    public IReadOnlyList<MovieDto> GenerateBatch(
        string localization, string seed, double likesAvg, double reviewsAvg, long page = 1, int pageSize = 20)
    {
        var data = _localization.GetValueOrDefault(localization) ?? _localization.Values.First();
        long startIndex = (Math.Max(1, page) - 1) * pageSize + 1;
        var list = new List<MovieDto>(pageSize);
        for (int i = 0; i < pageSize; i++)
            list.Add(GenerateMovie(data, seed, likesAvg, reviewsAvg, startIndex + i));
        return list;
    }

    private static MovieDto GenerateMovie(RegionData data, string seed, double likesAvg, double reviewsAvg, long index)
    {
        var coreRng = CreateRng(seed, data.Region, index, "core");
        var coreFaker = new Faker(data.BogusLocale) { Random = coreRng };

        string genre = coreRng.ArrayElement(data.Genres);
        string title = FillTemplate(coreRng.ArrayElement(data.TitleTemplates), data, coreRng, genre);
        string[] actors = [.. Enumerable.Range(0, coreRng.Int(2, 3)).Select(_ => coreFaker.Name.FullName())];
        int year = coreRng.Int(1985, 2026);

        int likes = AverageCount(likesAvg, CreateRng(seed, data.Region, index, "likes"));

        int reviewCount = AverageCount(reviewsAvg, CreateRng(seed, data.Region, index, "reviews_count"));
        var reviews = Enumerable.Range(0, reviewCount).Select(r =>
        {
            var rRng = CreateRng(seed, data.Region, index, $"review_{r}");
            var rFaker = new Faker(data.BogusLocale) { Random = rRng };
            string text = FillTemplate(rRng.ArrayElement(data.ReviewTemplates), data, rRng, genre);
            return new ReviewDto(rFaker.Name.FullName(), text);
        }).ToArray();

        return new MovieDto(index, title, actors, year, genre, likes, reviews);
    }

    private static Randomizer CreateRng(string seed, string localization, long index, string stream)
    {
        ulong hash = XxHash64.HashToUInt64(Encoding.UTF8.GetBytes($"{seed}|{localization}|{index}|{stream}"));
        return new Randomizer(unchecked((int)(hash ^ (hash >> 32))));
    }

    private static int AverageCount(double avg, Randomizer rng)
    {
        double clamped = Math.Clamp(avg, 0, 10);
        int whole = (int)Math.Floor(clamped);
        return whole + (rng.Double() < (clamped - whole) ? 1 : 0);
    }

    private static string FillTemplate(string temp, RegionData r, Randomizer rng, string genre) => temp
        .Replace("{adj}", rng.ArrayElement(r.Adjectives))
        .Replace("{noun}", rng.ArrayElement(r.Nouns))
        .Replace("{place}", rng.ArrayElement(r.Places))
        .Replace("{genre}", genre);
}