cmake_minimum_required(VERSION 3.14)
project(hackception LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 11)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_executable(game
    src/main.cpp
    src/ai.cpp
    src/controller.cpp
    src/display.cpp
    src/history.cpp
    src/input.cpp
    src/json_mode.cpp
    src/state.cpp
    src/wordbank.cpp
)

target_include_directories(game PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/src)

if(DEFINED ENABLE_WIDE_RANGE_QUESTION)
    target_compile_definitions(game PRIVATE ENABLE_WIDE_RANGE_QUESTION=${ENABLE_WIDE_RANGE_QUESTION})
endif()

if(MSVC)
    target_compile_options(game PRIVATE /W3)
    target_compile_definitions(game PRIVATE _CRT_SECURE_NO_WARNINGS)
else()
    target_compile_options(game PRIVATE -Wall -Wextra)
endif()
