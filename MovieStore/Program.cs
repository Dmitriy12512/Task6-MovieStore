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
    int count = 20) =>
{
    var safeCount = Math.Clamp(count, 1, 50);
    return Results.Ok(gen.GenerateBatch(localization ?? "", seed, likes, reviews, startIndex: 1, count: safeCount));
});

app.Run();