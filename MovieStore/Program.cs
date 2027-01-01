using MovieStore.Services;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<MovieGenerator>();

var app = builder.Build();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/localizations", (MovieGenerator gen) => Results.Ok(gen.GetLocalizations()));

app.MapGet("/api/movies", (
    MovieGenerator gen,
    string? localization = null,
    string seed = "482910475829104",
    double likes = 3.5,
    double reviews = 2.5,
    long page = 1,
    int pageSize = 20) =>
{
    var safePage = Math.Max(1, page);
    var safePageSize = Math.Clamp(pageSize, 1, 50);
    return Results.Ok(gen.GenerateBatch(localization ?? "", seed, likes, reviews, safePage, safePageSize));
});

app.Run();