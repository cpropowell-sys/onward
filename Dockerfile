FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build-env
WORKDIR /App

COPY . ./
ARG TARGETARCH
RUN dotnet restore -a $TARGETARCH
RUN dotnet publish -a $TARGETARCH -c Release -o out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /App
COPY --from=build-env /App/out .
ENV LUBELOGGER_LOGO_URL=/defaults/onward.svg LUBELOGGER_LOGO_SMALL_URL=/defaults/onward-mark.svg
EXPOSE 8080
CMD ["./CarCareTracker"]
