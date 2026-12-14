using System.Text.RegularExpressions;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddRazorPages();
builder.Services.AddHttpClient("thumbnails", client =>
{
    client.BaseAddress = new Uri("https://i.ytimg.com/vi/");
    client.Timeout = TimeSpan.FromSeconds(8);
    client.MaxResponseContentBufferSize = 512 * 1024;
}).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseRouting();

app.UseAuthorization();

app.MapRazorPages();
app.MapGet("/api/thumbnails/{videoId}", GetThumbnail);

app.Run();

static async Task<IResult> GetThumbnail(string videoId, IHttpClientFactory clients, HttpContext context,
    ILogger<Program> logger, CancellationToken cancellationToken)
{
    if (!Regex.IsMatch(videoId, @"\A[A-Za-z0-9_-]{11}\z"))
        return Results.BadRequest();

    try
    {
        using var client = clients.CreateClient("thumbnails");
        using var response = await client.GetAsync($"{videoId}/mqdefault.jpg", cancellationToken);
        if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            return Results.NotFound();
        if (!response.IsSuccessStatusCode || response.Content.Headers.ContentType?.MediaType != "image/jpeg")
            return Results.StatusCode(StatusCodes.Status502BadGateway);

        var image = await response.Content.ReadAsByteArrayAsync(cancellationToken);
        context.Response.Headers.CacheControl = "public, max-age=3600";
        return Results.File(image, "image/jpeg");
    }
    catch (HttpRequestException ex)
    {
        logger.LogWarning(ex, "YouTube thumbnail request failed for {VideoId}", videoId);
        return Results.StatusCode(StatusCodes.Status502BadGateway);
    }
    catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return Results.StatusCode(StatusCodes.Status504GatewayTimeout);
    }
}
